import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json } from '~/lib/api/handler';

export const prerender = false;

export const POST: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return json({ ok: false, error: 'id required' }, 400);

  const attendee = (
    await db.select().from(schema.mpAttendee).where(eq(schema.mpAttendee.id, id)).limit(1)
  )[0];
  if (!attendee) return json({ ok: false, error: 'not found' }, 404);

  if (attendee.checkedInAt) {
    return json({
      ok: true,
      alreadyCheckedIn: true,
      attendee: {
        id: attendee.id,
        email: attendee.email,
        first_name: attendee.firstName,
        last_name: attendee.lastName,
        tier: attendee.tier,
        checked_in_at: attendee.checkedInAt,
      },
    });
  }

  const now = Date.now();
  await db
    .update(schema.mpAttendee)
    .set({ checkedInAt: now })
    .where(eq(schema.mpAttendee.id, id));

  return json({
    ok: true,
    alreadyCheckedIn: false,
    attendee: {
      id: attendee.id,
      email: attendee.email,
      first_name: attendee.firstName,
      last_name: attendee.lastName,
      tier: attendee.tier,
      checked_in_at: now,
    },
  });
};
