// TODO(Q6): gate this route with admin auth before deploying to prod.
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, badRequest, json, parseJson, serverError } from '~/lib/api/handler';
import {
  CloudflareStreamError,
  CloudflareStreamNotConfiguredError,
  createLiveInput,
} from '~/lib/streams/cloudflare';

export const prerender = false;

const createSchema = z.object({
  event_id: z.string().min(1),
  provider: z.literal('cloudflare').default('cloudflare'),
});

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseJson(request, createSchema);
  if (!parsed.ok) return parsed.response;

  const event = (
    await db
      .select()
      .from(schema.mpEvents)
      .where(eq(schema.mpEvents.id, parsed.value.event_id))
      .limit(1)
  )[0];
  if (!event) return badRequest('event not found');

  let cfInput;
  try {
    cfInput = await createLiveInput({ name: event.slug });
  } catch (err) {
    if (err instanceof CloudflareStreamNotConfiguredError) {
      return json(
        { ok: false, error: 'CF_NOT_CONFIGURED', detail: err.message },
        503,
      );
    }
    if (err instanceof CloudflareStreamError) {
      return json(
        { ok: false, error: 'CF_API_ERROR', status: err.status, detail: err.message },
        502,
      );
    }
    return serverError(err instanceof Error ? err.message : 'unknown');
  }

  const id = uuid();
  try {
    await db.insert(schema.mpStreams).values({
      id,
      eventId: event.id,
      provider: 'cloudflare',
      providerInputId: cfInput.uid,
      playbackUrl: cfInput.playback.hls,
      state: 'idle',
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'db insert failed');
  }

  return json({
    ok: true,
    id,
    rtmps: cfInput.rtmps,
    playback_url: cfInput.playback.hls,
  });
};
