import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  brand_id: z.string().min(1).optional(),
  event_id: z.string().nullable().optional(),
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
  if (v.brand_id !== undefined) patch.brandId = v.brand_id;
  if (v.event_id !== undefined) patch.eventId = v.event_id ?? null;
  try {
    await db.update(schema.mpCollection).set(patch).where(eq(schema.mpCollection.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/collections', 303);
};

export const DELETE: APIRoute = async ({ params, request, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  try {
    await db.delete(schema.mpCollection).where(eq(schema.mpCollection.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/collections', 303);
};
