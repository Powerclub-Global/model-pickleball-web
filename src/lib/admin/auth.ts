// Minimal env-var-based admin auth.
//
// Why env-var basic and not Clerk: Q6 is unresolved; this is the lowest-risk
// path that's easy to swap. The password lives in the deploy env (encrypted
// at rest by Vercel), so we compare plaintext directly — no DB-side hash to
// protect against a database breach because we have no database storage of
// the password.
//
// Env required (production):
//   ADMIN_PASSWORD          plaintext, stored in Vercel encrypted env
//   ADMIN_SESSION_SECRET    random 32+ char string used for HMAC signing
//
// If either is unset, all admin auth fails closed (no anonymous access).

import type { AstroCookies } from 'astro';

const COOKIE_NAME = 'mp_admin_session';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 12; // 12h

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type LoginResult =
  | { ok: true; cookieValue: string; maxAgeSeconds: number }
  | { ok: false; reason: 'invalid_credentials' | 'not_configured' };

export async function loginWithPassword(password: string): Promise<LoginResult> {
  const expected = import.meta.env.ADMIN_PASSWORD;
  const secret = import.meta.env.ADMIN_SESSION_SECRET;
  if (!expected || !secret) return { ok: false, reason: 'not_configured' };
  if (password.length !== expected.length || !constantTimeEqual(password, expected)) {
    return { ok: false, reason: 'invalid_credentials' };
  }
  const expiry = Math.floor(Date.now() / 1000) + COOKIE_MAX_AGE_SECONDS;
  const sig = await hmacHex(secret, String(expiry));
  return { ok: true, cookieValue: `${expiry}.${sig}`, maxAgeSeconds: COOKIE_MAX_AGE_SECONDS };
}

export async function isAdminAuthenticated(cookies: AstroCookies): Promise<boolean> {
  const secret = import.meta.env.ADMIN_SESSION_SECRET;
  if (!secret) return false;
  const value = cookies.get(COOKIE_NAME)?.value;
  if (!value) return false;
  const [expStr, sig] = value.split('.');
  if (!expStr || !sig) return false;
  const expiry = Number(expStr);
  if (!Number.isFinite(expiry) || expiry < Math.floor(Date.now() / 1000)) return false;
  const expected = await hmacHex(secret, expStr);
  return constantTimeEqual(sig, expected);
}

export function setAdminCookie(cookies: AstroCookies, value: string, maxAgeSeconds: number): void {
  cookies.set(COOKIE_NAME, value, {
    httpOnly: true,
    secure: import.meta.env.PROD,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

export function clearAdminCookie(cookies: AstroCookies): void {
  cookies.delete(COOKIE_NAME, { path: '/' });
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;
