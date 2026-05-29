import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { lookInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, lookInputSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpLook).values({
      id,
      eventId: parsed.value.event_id,
      modelId: parsed.value.model_id,
      ordinal: parsed.value.ordinal,
      notes: parsed.value.notes || null,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect(`/admin/looks/${id}`, 303);
};
