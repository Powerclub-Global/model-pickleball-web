// Pin mutations. Single endpoint dispatching on _action:
//   _action=pin           + show_id, product_id, look_number?
//   _action=unpin         + pin_id
//   _action=unpin-all     + show_id

import type { APIRoute } from "astro";
import { requireSession } from "@/lib/session";
import { pinProduct, unpinProduct, unpinAll } from "@/lib/actions/pins";

export const prerender = false;

function bounce(referer: string | null, fallback: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: referer ?? fallback },
  });
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await requireSession(cookies);
  const form = await request.formData();
  const action = String(form.get("_action") ?? "");
  const referer = request.headers.get("referer");

  switch (action) {
    case "pin": {
      await pinProduct(form, session.sub);
      return bounce(referer, "/admin/shows");
    }
    case "unpin": {
      const pinId = String(form.get("pin_id") ?? "");
      if (!pinId) return new Response("missing pin_id", { status: 400 });
      await unpinProduct(pinId);
      return bounce(referer, "/admin/shows");
    }
    case "unpin-all": {
      const showId = String(form.get("show_id") ?? "");
      if (!showId) return new Response("missing show_id", { status: 400 });
      await unpinAll(showId);
      return bounce(referer, "/admin/shows");
    }
    default:
      return new Response("unknown action", { status: 400 });
  }
};
