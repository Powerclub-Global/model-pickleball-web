import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { lookPiecesInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, redirect }) => {
  const lookId = params.id;
  if (!lookId) return json({ ok: false, error: 'look id required' }, 400);
  const parsed = await parseBody(request, lookPiecesInputSchema);
  if (!parsed.ok) return parsed.response;

  try {
    await db.delete(schema.mpLookPiece).where(eq(schema.mpLookPiece.lookId, lookId));
    if (parsed.value.piece_ids.length > 0) {
      await db.insert(schema.mpLookPiece).values(
        parsed.value.piece_ids.map((pieceId, ordinal) => ({
          lookId,
          pieceId,
          ordinal,
        })),
      );
    }
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }

  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, count: parsed.value.piece_ids.length });
  }
  return redirect(`/admin/looks/${lookId}`, 303);
};
