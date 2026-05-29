import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, serverError } from '~/lib/api/handler';

export const prerender = false;

async function handleDelete(id: string): Promise<Response> {
  try {
    await db.delete(schema.mpSponsors).where(eq(schema.mpSponsors.id, id));
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'delete failed');
  }
  return json({ ok: true });
}

export const POST: APIRoute = async ({ request, params, redirect }) => {
  const ct = request.headers.get('content-type') ?? '';
  if (ct.includes('application/x-www-form-urlencoded') || ct.includes('multipart/form-data')) {
    const fd = await request.clone().formData();
    const m = (fd.get('_method') as string | null)?.toUpperCase();
    if (m === 'DELETE') {
      const id = params.id;
      if (!id) return badRequest('id required');
      await handleDelete(id);
      return redirect('/admin/sponsors', 303);
    }
  }
  return badRequest('use DELETE');
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return badRequest('id required');
  return handleDelete(id);
};
