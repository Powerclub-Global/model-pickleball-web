import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { modelInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, modelInputSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpModel).values({
      id,
      firstName: parsed.value.first_name,
      lastName: parsed.value.last_name,
      stageName: parsed.value.stage_name || null,
      agency: parsed.value.agency || null,
      email: parsed.value.email || null,
      phone: parsed.value.phone || null,
      status: parsed.value.status,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect('/admin/models', 303);
};
