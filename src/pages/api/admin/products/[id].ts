// Product mutations from the live cockpit (Sold out / Restock toggles).
//   _action=set-status + status=ACTIVE|SOLD_OUT|DRAFT|ARCHIVED
//
// Full product CRUD (create/edit/delete) ships in a later commit alongside
// the brands + products admin pages.

import type { APIRoute } from "astro";
import { requireSession } from "@/lib/session";
import { markProductActive, markProductSoldOut } from "@/lib/actions/pins";
import { prisma } from "@/lib/prisma";

export const prerender = false;

function bounce(referer: string | null, fallback: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: referer ?? fallback },
  });
}

export const POST: APIRoute = async ({ request, cookies, params }) => {
  await requireSession(cookies);
  const id = params.id!;
  const form = await request.formData();
  const action = String(form.get("_action") ?? "");
  const referer = request.headers.get("referer");

  switch (action) {
    case "set-status": {
      const status = String(form.get("status") ?? "");
      if (status === "SOLD_OUT") {
        await markProductSoldOut(id);
      } else if (status === "ACTIVE") {
        await markProductActive(id);
      } else if (["DRAFT", "ARCHIVED"].includes(status)) {
        await prisma.product.update({
          where: { id },
          data: { status: status as "DRAFT" | "ARCHIVED" },
        });
      } else {
        return new Response("invalid status", { status: 400 });
      }
      return bounce(referer, "/admin/products");
    }
    default:
      return new Response("unknown action", { status: 400 });
  }
};
