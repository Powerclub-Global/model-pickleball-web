import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { pieceInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, pieceInputSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpPiece).values({
      id,
      collectionId: parsed.value.collection_id,
      name: parsed.value.name,
      thumbnailUrl: parsed.value.thumbnail_url || null,
      priceCents: parsed.value.price_cents ?? null,
      shopifyProductId: parsed.value.shopify_product_id || null,
      shopifyVariantId: parsed.value.shopify_variant_id || null,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect('/admin/pieces', 303);
};
