import { asc, eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json, serverError } from '~/lib/api/handler';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const slug = url.searchParams.get('event_slug');
  if (!slug) return badRequest('event_slug query param required');
  try {
    const event = await db
      .select({ id: schema.mpEvents.id })
      .from(schema.mpEvents)
      .where(eq(schema.mpEvents.slug, slug))
      .limit(1);
    if (event.length === 0) return json({ items: [] });
    const rows = await db
      .select()
      .from(schema.mpSponsors)
      .where(eq(schema.mpSponsors.eventId, event[0].id))
      .orderBy(asc(schema.mpSponsors.ordinal));
    return json({ items: rows });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'query failed');
  }
};
