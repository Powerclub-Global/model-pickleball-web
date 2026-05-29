import { z } from 'zod';
import { loginWithPassword, setAdminCookie } from '~/lib/admin/auth';
import { type APIRoute, json, parseJson } from '~/lib/api/handler';

export const prerender = false;

const schema = z.object({ password: z.string().min(1) });

export const POST: APIRoute = async ({ request, cookies, redirect, url }) => {
  // Support both JSON (programmatic) and form (browser) callers
  const contentType = request.headers.get('content-type') ?? '';
  let password: string | null = null;

  if (contentType.includes('application/json')) {
    const parsed = await parseJson(request, schema);
    if (!parsed.ok) return parsed.response;
    password = parsed.value.password;
  } else {
    const form = await request.formData();
    const raw = form.get('password');
    if (typeof raw !== 'string' || raw.length === 0) {
      return json({ ok: false, error: 'password required' }, 400);
    }
    password = raw;
  }

  const result = await loginWithPassword(password);
  if (!result.ok) {
    if (result.reason === 'not_configured') {
      return json({ ok: false, error: 'ADMIN_AUTH_NOT_CONFIGURED' }, 503);
    }
    if (contentType.includes('application/json')) {
      return json({ ok: false, error: 'invalid credentials' }, 401);
    }
    return redirect(`/admin/login?err=1`, 303);
  }

  setAdminCookie(cookies, result.cookieValue, result.maxAgeSeconds);

  const next = url.searchParams.get('next') ?? '/admin';
  if (contentType.includes('application/json')) {
    return json({ ok: true, next });
  }
  return redirect(next, 303);
};
