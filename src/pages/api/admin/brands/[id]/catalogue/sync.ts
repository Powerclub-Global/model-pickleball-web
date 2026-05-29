// Pulls every product from a brand's Shopify Storefront, upserts as
// mp_piece rows into the supplied collection. Uses the brand's first
// variant as the canonical SKU (most brands don't use variants in the
// fashion-show context).

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';
import { listProducts, ShopifyError } from '~/lib/shopify/storefront';

export const prerender = false;

const bodySchema = z.object({
  collection_id: z.string().min(1),
});

export const POST: APIRoute = async ({ params, request }) => {
  const brandId = params.id;
  if (!brandId) return badRequest('brand id required');
  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;

  const brand = (
    await db.select().from(schema.mpBrand).where(eq(schema.mpBrand.id, brandId)).limit(1)
  )[0];
  if (!brand) return json({ ok: false, error: 'brand not found' }, 404);
  if (!brand.shopifyDomain || !brand.shopifyStorefrontToken) {
    return json(
      { ok: false, error: 'SHOPIFY_NOT_CONFIGURED', detail: 'brand has no shopify_domain or token' },
      503,
    );
  }

  const collection = (
    await db
      .select()
      .from(schema.mpCollection)
      .where(
        and(
          eq(schema.mpCollection.id, parsed.value.collection_id),
          eq(schema.mpCollection.brandId, brandId),
        ),
      )
      .limit(1)
  )[0];
  if (!collection) {
    return json(
      { ok: false, error: 'collection not found or does not belong to this brand' },
      404,
    );
  }

  let products;
  try {
    products = await listProducts({
      domain: brand.shopifyDomain,
      token: brand.shopifyStorefrontToken,
    });
  } catch (err) {
    if (err instanceof ShopifyError) {
      return json(
        { ok: false, error: 'SHOPIFY_API_ERROR', status: err.status, detail: err.message },
        502,
      );
    }
    return serverError(err instanceof Error ? err.message : 'shopify call failed');
  }

  const existing = await db
    .select({
      id: schema.mpPiece.id,
      shopifyProductId: schema.mpPiece.shopifyProductId,
    })
    .from(schema.mpPiece)
    .where(eq(schema.mpPiece.collectionId, collection.id));
  const byShopifyId = new Map(
    existing
      .filter((p) => p.shopifyProductId)
      .map((p) => [p.shopifyProductId as string, p.id]),
  );

  let created = 0;
  let updated = 0;
  for (const p of products) {
    const variant = p.variants[0];
    const baseFields = {
      collectionId: collection.id,
      name: p.title,
      thumbnailUrl: p.featuredImageUrl,
      priceCents: variant?.priceCents ?? null,
      shopifyProductId: p.id,
      shopifyVariantId: variant?.id ?? null,
    };
    const existingId = byShopifyId.get(p.id);
    if (existingId) {
      await db.update(schema.mpPiece).set(baseFields).where(eq(schema.mpPiece.id, existingId));
      updated++;
    } else {
      await db.insert(schema.mpPiece).values({ id: uuid(), ...baseFields });
      created++;
    }
  }

  return json({ ok: true, created, updated, total: products.length });
};
