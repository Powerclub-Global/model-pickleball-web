// TODO(Q6): gate this route with admin auth before deploying to prod.
import { eq, isNull, and } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseJson } from '~/lib/api/handler';

export const prerender = false;

const bodySchema = z.object({
  look_id: z.string().min(1),
});

export const POST: APIRoute = async ({ params, request }) => {
  const streamId = params.id;
  if (!streamId) return json({ ok: false, error: 'stream id required' }, 400);
  const parsed = await parseJson(request, bodySchema);
  if (!parsed.ok) return parsed.response;

  const stream = (
    await db.select().from(schema.mpStreams).where(eq(schema.mpStreams.id, streamId)).limit(1)
  )[0];
  if (!stream) return json({ ok: false, error: 'stream not found' }, 404);

  const look = (
    await db.select().from(schema.mpLook).where(eq(schema.mpLook.id, parsed.value.look_id)).limit(1)
  )[0];
  if (!look) return json({ ok: false, error: 'look not found' }, 404);

  const lookPieces = await db
    .select()
    .from(schema.mpLookPiece)
    .where(eq(schema.mpLookPiece.lookId, look.id));
  if (lookPieces.length === 0) {
    return json({ ok: false, error: 'look has no pieces' }, 400);
  }

  const now = Date.now();

  // Close any open appearances on this stream
  await db
    .update(schema.mpPieceAppearance)
    .set({ endedAt: now })
    .where(
      and(eq(schema.mpPieceAppearance.streamId, streamId), isNull(schema.mpPieceAppearance.endedAt)),
    );

  // Create new appearance per piece in the look (primary piece first by ordinal)
  const primary = lookPieces.sort((a, b) => a.ordinal - b.ordinal)[0];
  const id = uuid();
  await db.insert(schema.mpPieceAppearance).values({
    id,
    streamId,
    lookId: look.id,
    pieceId: primary.pieceId,
    modelId: look.modelId,
    startedAt: now,
  });

  return json({ ok: true, id, look_id: look.id, started_at: now });
};
