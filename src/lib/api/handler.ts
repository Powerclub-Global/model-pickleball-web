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

/**
 * Parse JSON or form-encoded body and validate against a zod schema.
 * Used by admin CRUD endpoints that accept both browser form posts and JSON.
 */
export async function parseBody<T>(
  request: Request,
  schema: ZodSchema<T>,
): Promise<{ ok: true; value: T } | { ok: false; response: Response }> {
  const ct = request.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    return parseJson(request, schema);
  }
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return { ok: false, response: badRequest('invalid form body') };
  }
  const raw: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) {
    if (k.endsWith('[]')) {
      const key = k.slice(0, -2);
      const arr = (raw[key] as unknown[]) ?? [];
      arr.push(v);
      raw[key] = arr;
    } else if (raw[k] !== undefined) {
      const existing = Array.isArray(raw[k]) ? (raw[k] as unknown[]) : [raw[k]];
      existing.push(v);
      raw[k] = existing;
    } else {
      raw[k] = v === '' ? undefined : v;
    }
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

/**
 * Wrap the start of a form POST endpoint with Turnstile verification.
 * Returns either a 401 Response (caller returns it directly) or null if
 * verification passed (or TURNSTILE_SECRET is unset, dev mode).
 */
export async function requireTurnstile(request: Request): Promise<Response | null> {
  const { verifyTurnstile } = await import('~/lib/forms/turnstile');
  const token = turnstileTokenFromHeaders(request.headers);
  const result = await verifyTurnstile(token);
  if (!result.ok) {
    return json({ ok: false, error: 'turnstile_failed', detail: result.error }, 401);
  }
  return null;
}

export type { APIRoute };
