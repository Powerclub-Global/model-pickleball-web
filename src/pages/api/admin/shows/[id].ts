// Show-scoped mutations. Single endpoint dispatching on a form field
// "_action" so HTML forms can POST without per-action endpoints.
//
//   _action=set-status   + status=LIVE|SCHEDULED|ENDED
//   _action=add-segment  + brand_id, starts_at, duration_s, notes?
//   _action=delete-segment + segment_id
//   _action=delete-show
//   _action=update       + slug, title, subtitle?, hero_image?, live_input_id,
//                          starts_at, ends_at?, status

import type { APIRoute } from "astro";
import { requireSession } from "@/lib/session";
import {
  updateShow,
  deleteShow,
  setShowStatus,
  createSegment,
  deleteSegment,
} from "@/lib/actions/shows";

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
      if (!["SCHEDULED", "LIVE", "ENDED"].includes(status)) {
        return new Response("invalid status", { status: 400 });
      }
      await setShowStatus(id, status as "SCHEDULED" | "LIVE" | "ENDED");
      return bounce(referer, `/admin/shows/${id}`);
    }
    case "add-segment": {
      await createSegment(id, form);
      return bounce(referer, `/admin/shows/${id}`);
    }
    case "delete-segment": {
      const segmentId = String(form.get("segment_id") ?? "");
      if (!segmentId) return new Response("missing segment_id", { status: 400 });
      await deleteSegment(id, segmentId);
      return bounce(referer, `/admin/shows/${id}`);
    }
    case "delete-show": {
      await deleteShow(id);
      return new Response(null, {
        status: 303,
        headers: { Location: "/admin/shows" },
      });
    }
    case "update": {
      await updateShow(id, form);
      return bounce(referer, `/admin/shows/${id}`);
    }
    default:
      return new Response("unknown action", { status: 400 });
  }
};
