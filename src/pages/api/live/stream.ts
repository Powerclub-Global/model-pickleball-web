// SSE long-poll endpoint. Astro variant of FFE's app/api/live/stream/route.ts.
//
// The /live page's LiveDashboard React island subscribes to this stream via
// EventSource. We poll Prisma every 2s, diff a version string, and only emit
// a `state` event when the live state actually changed. In between we send
// `ping` events to keep the connection alive (and let the client know the
// pipe is healthy).
//
// On Vercel the function dies at the platform's max duration; the client's
// EventSource auto-reconnects so the experience feels continuous.

import type { APIRoute } from "astro";
import { getLiveState, liveStateVersion } from "@/lib/live-state";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastVersion = "";
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const push = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          /* controller closed */
        }
      };

      const tick = async () => {
        if (closed) return;
        try {
          const state = await getLiveState();
          const v = liveStateVersion(state);
          if (v !== lastVersion) {
            lastVersion = v;
            push("state", state);
          } else {
            push("ping", { at: Date.now() });
          }
        } catch (err) {
          push("error", {
            message: err instanceof Error ? err.message : String(err),
          });
        }
      };

      // Initial state immediately
      await tick();

      timer = setInterval(tick, 2000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
};
