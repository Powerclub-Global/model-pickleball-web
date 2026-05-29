import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json } from '~/lib/api/handler';
import { verifyWebhookSignature } from '~/lib/streams/cloudflare';

export const prerender = false;

type CfLiveInputEvent = {
  notification_name?: string;
  input_id?: string;
  event_type?: 'live_input.connected' | 'live_input.disconnected' | 'live_input.errored';
  updated_at?: string;
  live_input_errored?: {
    error?: { code?: string; message?: string };
    video_codec?: string;
    audio_codec?: string;
  };
};

const SIG_HEADER = 'webhook-signature';

export const POST: APIRoute = async ({ request }) => {
  const secret = import.meta.env.CLOUDFLARE_STREAM_WEBHOOK_SECRET;
  const raw = await request.text();

  if (secret) {
    const ok = await verifyWebhookSignature({
      signatureHeader: request.headers.get(SIG_HEADER),
      body: raw,
      secret,
    });
    if (!ok) return json({ ok: false, error: 'signature verification failed' }, 401);
  }
  // If no secret is configured, accept unsigned (dev mode). Prod deploy must set the secret.

  let event: CfLiveInputEvent;
  try {
    event = JSON.parse(raw) as CfLiveInputEvent;
  } catch {
    return json({ ok: false, error: 'invalid JSON body' }, 400);
  }

  const inputId = event.input_id;
  if (!inputId) return json({ ok: false, error: 'missing input_id' }, 400);

  const row = (
    await db
      .select()
      .from(schema.mpStreams)
      .where(eq(schema.mpStreams.providerInputId, inputId))
      .limit(1)
  )[0];
  if (!row) {
    // Unknown input — ack so CF doesn't retry forever
    return json({ ok: true, ignored: true, reason: 'unknown input_id' });
  }

  const now = Date.now();
  switch (event.event_type) {
    case 'live_input.connected':
      await db
        .update(schema.mpStreams)
        .set({ state: 'live', startedAt: now })
        .where(eq(schema.mpStreams.id, row.id));
      break;
    case 'live_input.disconnected':
      await db
        .update(schema.mpStreams)
        .set({ state: 'ended', endedAt: now })
        .where(eq(schema.mpStreams.id, row.id));
      break;
    case 'live_input.errored':
      console.error('[cf-stream-webhook] input errored', {
        inputId,
        error: event.live_input_errored,
      });
      break;
    default:
      return json({ ok: true, ignored: true, reason: 'unknown event_type' });
  }

  return json({ ok: true });
};
