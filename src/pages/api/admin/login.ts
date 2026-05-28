// Login endpoint. Receives a form-encoded POST from /admin/login,
// verifies the credentials, sets the JWT cookie, and 302s to ?next= or /admin.

import type { APIRoute } from "astro";
import { prisma } from "@/lib/prisma";
import {
  JWT_COOKIE,
  JWT_MAX_AGE_S,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

export const prerender = false;

function bounceWithError(next: string, message: string) {
  const params = new URLSearchParams({ error: message, next });
  return new Response(null, {
    status: 303,
    headers: { Location: `/admin/login?${params.toString()}` },
  });
}

function isSafeNext(value: string): boolean {
  return value.startsWith("/admin") && !value.startsWith("//");
}

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").toLowerCase().trim();
  const password = String(form.get("password") ?? "");
  const rawNext = String(form.get("next") ?? "/admin");
  const next = isSafeNext(rawNext) ? rawNext : "/admin";

  if (!email || !password) {
    return bounceWithError(next, "Email and password are required.");
  }

  const user = await prisma.adminUser.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return bounceWithError(next, "Invalid credentials.");
  }

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { last_login_at: new Date() },
  });

  const token = await signSessionToken({
    sub: user.id,
    role: user.role,
    brand_id: user.brand_id,
  });

  cookies.set(JWT_COOKIE, token, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: JWT_MAX_AGE_S,
  });

  return new Response(null, {
    status: 303,
    headers: { Location: next },
  });
};
