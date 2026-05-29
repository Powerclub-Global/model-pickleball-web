import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';
import { eventInputSchema } from '~/lib/validators/admin';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, eventInputSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpEvents).values({
      id,
      slug: parsed.value.slug,
      title: parsed.value.title,
      venueId: parsed.value.venue_id || null,
      startsAt: parsed.value.starts_at,
      endsAt: parsed.value.ends_at ?? null,
      status: parsed.value.status,
      heroImageUrl: parsed.value.hero_image_url || null,
      ticketUrl: parsed.value.ticket_url || null,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect('/admin/events', 303);
};
