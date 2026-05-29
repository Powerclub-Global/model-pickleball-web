import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  contact_email: z.string().email().or(z.literal('')).optional(),
  shopify_domain: z.string().or(z.literal('')).optional(),
  shopify_storefront_token: z.string().or(z.literal('')).optional(),
  tier: z.enum(['title', 'presenting', 'court', 'gifting']).nullable().optional(),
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
  if (v.contact_email !== undefined) patch.contactEmail = v.contact_email || null;
  if (v.shopify_domain !== undefined) patch.shopifyDomain = v.shopify_domain || null;
  if (v.shopify_storefront_token !== undefined)
    patch.shopifyStorefrontToken = v.shopify_storefront_token || null;
  if (v.tier !== undefined) patch.tier = v.tier ?? null;
  try {
    await db.update(schema.mpBrand).set(patch).where(eq(schema.mpBrand.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/brands', 303);
};

export const DELETE: APIRoute = async ({ params, request, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  try {
    await db.delete(schema.mpBrand).where(eq(schema.mpBrand.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/brands', 303);
};
