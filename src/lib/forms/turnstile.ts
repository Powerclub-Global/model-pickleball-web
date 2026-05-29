// Cloudflare Turnstile siteverify wrapper.
// Fails open in dev (TURNSTILE_SECRET unset) so local dev works without a
// real Turnstile widget on every form.

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type TurnstileResult =
  | { ok: true; verified: boolean }
  | { ok: false; error: string };

export async function verifyTurnstile(token: string | null | undefined): Promise<TurnstileResult> {
  const secret = import.meta.env.TURNSTILE_SECRET;
  if (!secret) return { ok: true, verified: false }; // dev mode — pass through
  if (!token) return { ok: false, error: 'missing turnstile token' };
  try {
    const res = await fetch(SITEVERIFY, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }).toString(),
    });
    const body = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (body.success) return { ok: true, verified: true };
    return { ok: false, error: (body['error-codes'] ?? ['siteverify failed']).join(',') };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'siteverify error' };
  }
}
