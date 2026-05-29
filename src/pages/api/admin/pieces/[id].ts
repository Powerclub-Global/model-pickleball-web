import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  collection_id: z.string().min(1).optional(),
  thumbnail_url: z.string().url().or(z.literal('')).optional(),
  price_cents: z.coerce.number().int().min(0).optional(),
  shopify_product_id: z.string().or(z.literal('')).optional(),
  shopify_variant_id: z.string().or(z.literal('')).optional(),
});

export const POST: APIRoute = async (ctx) => {
  const ct = ctx.request.headers.get('content-type') ?? '';
  if (ct.includes('application/x-www-form-urlencoded') || ct.includes('multipart/form-data')) {
    const fd = await ctx.request.clone().formData();
    const m = (fd.get('_method') as string | null)?.toUpperCase();
    if (m === 'DELETE') return DELETE(ctx);
    if (m === 'PATCH') return PATCH(ctx);
  }
  return badRequest('use PATCH or DELETE');
};

export const PATCH: APIRoute = async ({ request, params, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  const parsed = await parseBody(request, patchSchema);
  if (!parsed.ok) return parsed.response;
  const v = parsed.value;
  const patch: Record<string, unknown> = {};
  if (v.name !== undefined) patch.name = v.name;
  if (v.collection_id !== undefined) patch.collectionId = v.collection_id;
  if (v.thumbnail_url !== undefined) patch.thumbnailUrl = v.thumbnail_url || null;
  if (v.price_cents !== undefined) patch.priceCents = v.price_cents;
  if (v.shopify_product_id !== undefined) patch.shopifyProductId = v.shopify_product_id || null;
  if (v.shopify_variant_id !== undefined) patch.shopifyVariantId = v.shopify_variant_id || null;
  try {
    await db.update(schema.mpPiece).set(patch).where(eq(schema.mpPiece.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/pieces', 303);
};

export const DELETE: APIRoute = async ({ params, request, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  try {
    await db.delete(schema.mpPiece).where(eq(schema.mpPiece.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/pieces', 303);
};
