import { and, eq, or, like, desc } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, badRequest, json } from '~/lib/api/handler';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const eventSlug = url.searchParams.get('event_slug');
  const q = (url.searchParams.get('q') ?? '').trim();

  if (!eventSlug) return badRequest('event_slug required');

  const event = (
    await db
      .select({ id: schema.mpEvents.id })
      .from(schema.mpEvents)
      .where(eq(schema.mpEvents.slug, eventSlug))
      .limit(1)
  )[0];
  if (!event) return json({ ok: true, items: [] });

  const whereEvent = eq(schema.mpAttendee.eventId, event.id);
  const filtered = q
    ? and(
        whereEvent,
        or(
          like(schema.mpAttendee.email, `%${q.toLowerCase()}%`),
          like(schema.mpAttendee.firstName, `%${q}%`),
          like(schema.mpAttendee.lastName, `%${q}%`),
          eq(schema.mpAttendee.qrToken, q),
        ),
      )
    : whereEvent;

  const items = await db
    .select({
      id: schema.mpAttendee.id,
      email: schema.mpAttendee.email,
      first_name: schema.mpAttendee.firstName,
      last_name: schema.mpAttendee.lastName,
      tier: schema.mpAttendee.tier,
      qr_token: schema.mpAttendee.qrToken,
      checked_in_at: schema.mpAttendee.checkedInAt,
      source_platform: schema.mpAttendee.sourcePlatform,
    })
    .from(schema.mpAttendee)
    .where(filtered)
    .orderBy(desc(schema.mpAttendee.createdAt))
    .limit(50);

  return json({ ok: true, items });
};
