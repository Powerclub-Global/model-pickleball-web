import { eq, isNull, and, desc } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json } from '~/lib/api/handler';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const streamId = params.id;
  if (!streamId) return json({ ok: false, error: 'stream id required' }, 400);

  const appearance = (
    await db
      .select()
      .from(schema.mpPieceAppearance)
      .where(
        and(
          eq(schema.mpPieceAppearance.streamId, streamId),
          isNull(schema.mpPieceAppearance.endedAt),
        ),
      )
      .orderBy(desc(schema.mpPieceAppearance.startedAt))
      .limit(1)
  )[0];

  if (!appearance) return json({ ok: true, active: null });

  const [look, model, pieces] = await Promise.all([
    appearance.lookId
      ? db.select().from(schema.mpLook).where(eq(schema.mpLook.id, appearance.lookId)).limit(1)
      : Promise.resolve([]),
    db.select().from(schema.mpModel).where(eq(schema.mpModel.id, appearance.modelId)).limit(1),
    appearance.lookId
      ? db
          .select({
            id: schema.mpPiece.id,
            name: schema.mpPiece.name,
            thumbnailUrl: schema.mpPiece.thumbnailUrl,
            priceCents: schema.mpPiece.priceCents,
            shopifyProductId: schema.mpPiece.shopifyProductId,
            ordinal: schema.mpLookPiece.ordinal,
          })
          .from(schema.mpLookPiece)
          .innerJoin(schema.mpPiece, eq(schema.mpLookPiece.pieceId, schema.mpPiece.id))
          .where(eq(schema.mpLookPiece.lookId, appearance.lookId))
      : Promise.resolve([]),
  ]);

  return json({
    ok: true,
    active: {
      appearance_id: appearance.id,
      started_at: appearance.startedAt,
      look: look[0] ?? null,
      model: model[0] ?? null,
      pieces: pieces.sort((a, b) => a.ordinal - b.ordinal),
    },
  });
};
