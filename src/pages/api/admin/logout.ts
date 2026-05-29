import { clearAdminCookie } from '~/lib/admin/auth';
import { type APIRoute, json } from '~/lib/api/handler';

export const prerender = false;

export const POST: APIRoute = async ({ cookies, redirect, request }) => {
  clearAdminCookie(cookies);
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/login', 303);
};
