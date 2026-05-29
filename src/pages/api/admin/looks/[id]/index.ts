import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const patchSchema = z.object({
  event_id: z.string().min(1).optional(),
  model_id: z.string().min(1).optional(),
  ordinal: z.coerce.number().int().min(1).optional(),
  notes: z.string().or(z.literal('')).optional(),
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
  if (v.event_id !== undefined) patch.eventId = v.event_id;
  if (v.model_id !== undefined) patch.modelId = v.model_id;
  if (v.ordinal !== undefined) patch.ordinal = v.ordinal;
  if (v.notes !== undefined) patch.notes = v.notes || null;
  try {
    await db.update(schema.mpLook).set(patch).where(eq(schema.mpLook.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect(`/admin/looks/${id}`, 303);
};

export const DELETE: APIRoute = async ({ params, request, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  try {
    await db.delete(schema.mpLookPiece).where(eq(schema.mpLookPiece.lookId, id));
    await db.delete(schema.mpLook).where(eq(schema.mpLook.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/looks', 303);
};
