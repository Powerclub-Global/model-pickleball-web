import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const patchSchema = z.object({
  first_name: z.string().min(1).optional(),
  last_name: z.string().min(1).optional(),
  stage_name: z.string().or(z.literal('')).optional(),
  agency: z.string().or(z.literal('')).optional(),
  email: z.string().email().or(z.literal('')).optional(),
  phone: z.string().or(z.literal('')).optional(),
  status: z.enum(['prospect', 'confirmed', 'alumni']).optional(),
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
  if (v.first_name !== undefined) patch.firstName = v.first_name;
  if (v.last_name !== undefined) patch.lastName = v.last_name;
  if (v.stage_name !== undefined) patch.stageName = v.stage_name || null;
  if (v.agency !== undefined) patch.agency = v.agency || null;
  if (v.email !== undefined) patch.email = v.email || null;
  if (v.phone !== undefined) patch.phone = v.phone || null;
  if (v.status !== undefined) patch.status = v.status;
  try {
    await db.update(schema.mpModel).set(patch).where(eq(schema.mpModel.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/models', 303);
};

export const DELETE: APIRoute = async ({ params, request, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  try {
    await db.delete(schema.mpModel).where(eq(schema.mpModel.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/models', 303);
};
