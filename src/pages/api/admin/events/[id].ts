import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const patchSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  title: z.string().min(1).optional(),
  starts_at: z.coerce.number().int().optional(),
  ends_at: z.coerce.number().int().nullable().optional(),
  status: z.enum(['draft', 'announced', 'live', 'completed', 'archived']).optional(),
  hero_image_url: z.string().url().or(z.literal('')).optional(),
  ticket_url: z.string().url().or(z.literal('')).optional(),
});

export const POST: APIRoute = async ({ request, params, redirect }) => {
  // Browser form posts can't send PATCH/DELETE — use _method override.
  const ct = request.headers.get('content-type') ?? '';
  if (ct.includes('application/x-www-form-urlencoded') || ct.includes('multipart/form-data')) {
    const fd = await request.clone().formData();
    const m = (fd.get('_method') as string | null)?.toUpperCase();
    if (m === 'DELETE') return DELETE({ request, params, redirect } as Parameters<APIRoute>[0]);
    if (m === 'PATCH') return PATCH({ request, params, redirect } as Parameters<APIRoute>[0]);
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
  if (v.slug !== undefined) patch.slug = v.slug;
  if (v.title !== undefined) patch.title = v.title;
  if (v.starts_at !== undefined) patch.startsAt = v.starts_at;
  if (v.ends_at !== undefined) patch.endsAt = v.ends_at;
  if (v.status !== undefined) patch.status = v.status;
  if (v.hero_image_url !== undefined) patch.heroImageUrl = v.hero_image_url || null;
  if (v.ticket_url !== undefined) patch.ticketUrl = v.ticket_url || null;
  patch.updatedAt = Date.now();
  try {
    await db.update(schema.mpEvents).set(patch).where(eq(schema.mpEvents.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'update failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/events', 303);
};

export const DELETE: APIRoute = async ({ params, request, redirect }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  try {
    await db.delete(schema.mpEvents).where(eq(schema.mpEvents.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true });
  }
  return redirect('/admin/events', 303);
};
