// TODO(Q6): gate this route with admin auth before deploying to prod.
import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json, serverError } from '~/lib/api/handler';
import {
  CloudflareStreamError,
  CloudflareStreamNotConfiguredError,
  deleteLiveInput,
  getLiveInput,
} from '~/lib/streams/cloudflare';

export const prerender = false;

async function loadStream(id: string) {
  return (
    await db.select().from(schema.mpStreams).where(eq(schema.mpStreams.id, id)).limit(1)
  )[0];
}

export const GET: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return json({ ok: false, error: 'id required' }, 400);
  const row = await loadStream(id);
  if (!row) return json({ ok: false, error: 'not found' }, 404);

  let cfStatus: string | null = null;
  if (row.providerInputId) {
    try {
      const cf = await getLiveInput(row.providerInputId);
      cfStatus = cf.status?.current?.state ?? null;
    } catch (err) {
      if (
        !(err instanceof CloudflareStreamError) &&
        !(err instanceof CloudflareStreamNotConfiguredError)
      ) {
        return serverError(err instanceof Error ? err.message : 'unknown');
      }
      // soft-fail: return DB state without CF refresh
    }
  }

  return json({ ok: true, stream: row, cf_status: cfStatus });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return json({ ok: false, error: 'id required' }, 400);
  const row = await loadStream(id);
  if (!row) return json({ ok: false, error: 'not found' }, 404);

  if (row.providerInputId) {
    try {
      await deleteLiveInput(row.providerInputId);
    } catch (err) {
      if (err instanceof CloudflareStreamNotConfiguredError) {
        return json({ ok: false, error: 'CF_NOT_CONFIGURED' }, 503);
      }
      if (err instanceof CloudflareStreamError && err.status !== 404) {
        return json(
          { ok: false, error: 'CF_API_ERROR', status: err.status, detail: err.message },
          502,
        );
      }
      // CF 404 = already gone, fine to continue
    }
  }

  await db.delete(schema.mpStreams).where(eq(schema.mpStreams.id, id));
  return json({ ok: true });
};
