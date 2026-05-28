// Astro middleware — protects /admin/* routes behind the JWT cookie.
//
// Mirrors FFE's proxy.ts (Next 16 named middleware) but uses Astro's
// onRequest hook. The login page itself stays open so users can sign in.

import type { MiddlewareHandler } from "astro";
import { JWT_COOKIE, verifySessionToken } from "@/lib/auth";

export const onRequest: MiddlewareHandler = async (context, next) => {
  const { url, cookies, redirect, locals } = context;
  const path = url.pathname;

  // Anything outside /admin is public.
  if (!path.startsWith("/admin")) return next();

  // Login screen itself must be reachable without a session.
  if (path === "/admin/login" || path.startsWith("/admin/login/")) {
    return next();
  }

  const token = cookies.get(JWT_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    return redirect(`/admin/login?next=${encodeURIComponent(path)}`);
  }

  // Stash session on locals so admin pages can read it without re-verifying.
  // Augmenting Astro.Locals requires a global declaration — see env.d.ts.
  locals.adminSession = session;

  return next();
};
