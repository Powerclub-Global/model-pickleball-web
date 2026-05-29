import { defineMiddleware } from 'astro:middleware';
import { isAdminAuthenticated } from '~/lib/admin/auth';

const ADMIN_PAGE_PREFIX = '/admin';
const ADMIN_API_PREFIX = '/api/admin';

const UNGATED_PAGE_PATHS = new Set<string>(['/admin/login']);
const UNGATED_API_PATHS = new Set<string>(['/api/admin/login', '/api/admin/logout']);

export const onRequest = defineMiddleware(async ({ request, cookies, url, redirect }, next) => {
  const pathname = url.pathname;

  const isAdminPage =
    pathname === ADMIN_PAGE_PREFIX || pathname.startsWith(ADMIN_PAGE_PREFIX + '/');
  const isAdminApi =
    pathname === ADMIN_API_PREFIX || pathname.startsWith(ADMIN_API_PREFIX + '/');

  if (!isAdminPage && !isAdminApi) return next();

  if (isAdminPage && UNGATED_PAGE_PATHS.has(pathname)) return next();
  if (isAdminApi && UNGATED_API_PATHS.has(pathname)) return next();

  if (await isAdminAuthenticated(cookies)) return next();

  if (isAdminApi) {
    return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  }

  const nextParam = encodeURIComponent(pathname + url.search);
  return redirect(`/admin/login?next=${nextParam}`, 302);
});
