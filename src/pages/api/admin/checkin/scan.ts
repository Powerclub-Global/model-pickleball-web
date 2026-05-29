// Accepts a QR token (scanned or pasted) and marks the attendee checked in.
// Idempotent: returns alreadyCheckedIn=true if the row is already marked.

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json, parseBody } from '~/lib/api/handler';

export const prerender = false;

const bodySchema = z.object({ qr_token: z.string().min(1) });

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;

  const attendee = (
    await db
      .select()
      .from(schema.mpAttendee)
      .where(eq(schema.mpAttendee.qrToken, parsed.value.qr_token.trim()))
      .limit(1)
  )[0];
  if (!attendee) return json({ ok: false, error: 'unknown token' }, 404);

  if (attendee.checkedInAt) {
    return json({
      ok: true,
      alreadyCheckedIn: true,
      attendee: { id: attendee.id, email: attendee.email, tier: attendee.tier },
    });
  }

  const now = Date.now();
  await db
    .update(schema.mpAttendee)
    .set({ checkedInAt: now })
    .where(eq(schema.mpAttendee.id, attendee.id));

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
