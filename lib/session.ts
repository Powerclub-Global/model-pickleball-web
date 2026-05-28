// Astro variant of the FFE session helper. Reads the admin JWT from an
// APIContext (cookies extracted from incoming request) and returns the
// decoded payload. The signing/verification logic lives in `lib/auth.ts`
// and is framework-free.

import type { AstroCookies } from "astro";
import { JWT_COOKIE, verifySessionToken, type SessionPayload } from "@/lib/auth";

export async function getSession(cookies: AstroCookies): Promise<SessionPayload | null> {
  const token = cookies.get(JWT_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireSession(cookies: AstroCookies): Promise<SessionPayload> {
  const session = await getSession(cookies);
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}
