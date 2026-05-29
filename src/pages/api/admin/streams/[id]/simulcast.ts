// Manage simulcast targets for a Cloudflare Stream live input.
// CF supports YouTube / Facebook / Twitch / Twitter natively.
// IG and TikTok must be bridged through Restream — pass that RTMP URL/key here.

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json } from '~/lib/api/handler';
import {
  CloudflareStreamError,
  CloudflareStreamNotConfiguredError,
  createSimulcastOutput,
  deleteSimulcastOutput,
  listSimulcastOutputs,
} from '~/lib/streams/cloudflare';

export const prerender = false;

const createSchema = z.object({
  url: z.string().url(),
  stream_key: z.string().min(1),
});

async function loadInputUid(id: string): Promise<string | null> {
  const row = (
    await db.select().from(schema.mpStreams).where(eq(schema.mpStreams.id, id)).limit(1)
  )[0];
  return row?.providerInputId ?? null;
}

function handleCfError(err: unknown): Response {
  if (err instanceof CloudflareStreamNotConfiguredError) {
    return json({ ok: false, error: 'CF_NOT_CONFIGURED' }, 503);
  }
  if (err instanceof CloudflareStreamError) {
    return json(
      { ok: false, error: 'CF_API_ERROR', status: err.status, detail: err.message },
      502,
    );
  }
  return json({ ok: false, error: err instanceof Error ? err.message : 'unknown' }, 500);
}

export const GET: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return badRequest('stream id required');
  const uid = await loadInputUid(id);
  if (!uid) return json({ ok: false, error: 'stream not found' }, 404);
  try {
    const outputs = await listSimulcastOutputs(uid);
    return json({ ok: true, outputs });
  } catch (err) {
    return handleCfError(err);
  }
};

export const POST: APIRoute = async ({ params, request }) => {
  const id = params.id;
  if (!id) return badRequest('stream id required');
  const uid = await loadInputUid(id);
  if (!uid) return json({ ok: false, error: 'stream not found' }, 404);
  const parsed = await (await import('~/lib/api/handler')).parseBody(request, createSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const out = await createSimulcastOutput(uid, {
      url: parsed.value.url,
      streamKey: parsed.value.stream_key,
    });
    return json({ ok: true, output: out });
  } catch (err) {
    return handleCfError(err);
  }
};

export const DELETE: APIRoute = async ({ params, url }) => {
  const id = params.id;
  const outputUid = url.searchParams.get('output_uid');
  if (!id) return badRequest('stream id required');
  if (!outputUid) return badRequest('output_uid query param required');
  const uid = await loadInputUid(id);
  if (!uid) return json({ ok: false, error: 'stream not found' }, 404);
  try {
    await deleteSimulcastOutput(uid, outputUid);
    return json({ ok: true });
  } catch (err) {
    return handleCfError(err);
  }
};
