import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { brandInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, brandInputSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpBrand).values({
      id,
      name: parsed.value.name,
      contactEmail: parsed.value.contact_email || null,
      shopifyDomain: parsed.value.shopify_domain || null,
      shopifyStorefrontToken: parsed.value.shopify_storefront_token || null,
      tier: parsed.value.tier ?? null,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect('/admin/brands', 303);
};
