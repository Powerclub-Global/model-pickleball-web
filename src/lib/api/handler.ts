import type { APIRoute } from 'astro';
import type { ZodSchema } from 'zod';

type OkResponse = { ok: true; id: string };
type ErrResponse = { ok: false; error: string; details?: unknown };

export function json<T>(body: T, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function ok(id: string): Response {
  return json<OkResponse>({ ok: true, id }, 200);
}

export function badRequest(error: string, details?: unknown): Response {
  return json<ErrResponse>({ ok: false, error, ...(details ? { details } : {}) }, 400);
}

export function serverError(error: string): Response {
  return json<ErrResponse>({ ok: false, error }, 500);
}

export async function parseJson<T>(
  request: Request,
  schema: ZodSchema<T>,
): Promise<{ ok: true; value: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: badRequest('invalid JSON body') };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, response: badRequest('validation failed', parsed.error.format()) };
  }
  return { ok: true, value: parsed.data };
}

export function turnstileTokenFromHeaders(headers: Headers): string | null {
  return headers.get('cf-turnstile-token');
}

export type { APIRoute };
