import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { collectionInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, collectionInputSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpCollection).values({
      id,
      brandId: parsed.value.brand_id,
      eventId: parsed.value.event_id ?? null,
      name: parsed.value.name,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect('/admin/collections', 303);
};
