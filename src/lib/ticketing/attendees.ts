import { and, eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { sendTicketEmail } from '~/lib/email/resend';

export type AttendeeUpsertInput = {
  eventId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  sourcePlatform: 'eventbrite' | 'luma' | 'partiful' | 'walkin' | 'manual';
  sourceOrderId?: string | null;
  tier?: 'general' | 'vip' | 'comp';
  raw?: unknown;
};

export type AttendeeUpsertResult = {
  attendeeId: string;
  qrToken: string;
  created: boolean;
};

/**
 * Upsert an attendee by (event_id, email). New rows get a fresh QR token.
 * Existing rows are updated in place — QR token preserved so existing scans
 * still work after re-ingestion.
 */
export async function upsertAttendee(input: AttendeeUpsertInput): Promise<AttendeeUpsertResult> {
  const existing = (
    await db
      .select()
      .from(schema.mpAttendee)
      .where(
        and(
          eq(schema.mpAttendee.eventId, input.eventId),
          eq(schema.mpAttendee.email, input.email.toLowerCase()),
        ),
      )
      .limit(1)
  )[0];

  if (existing) {
    await db
      .update(schema.mpAttendee)
      .set({
        firstName: input.firstName ?? existing.firstName,
        lastName: input.lastName ?? existing.lastName,
        phone: input.phone ?? existing.phone,
        sourcePlatform: input.sourcePlatform,
        sourceOrderId: input.sourceOrderId ?? existing.sourceOrderId,
        tier: input.tier ?? existing.tier,
        raw: input.raw ? JSON.stringify(input.raw) : existing.raw,
      })
      .where(eq(schema.mpAttendee.id, existing.id));
    return { attendeeId: existing.id, qrToken: existing.qrToken, created: false };
  }

  const attendeeId = uuid();
  const qrToken = uuid().replace(/-/g, '');
  await db.insert(schema.mpAttendee).values({
    id: attendeeId,
    eventId: input.eventId,
    email: input.email.toLowerCase(),
    firstName: input.firstName ?? null,
    lastName: input.lastName ?? null,
    phone: input.phone ?? null,
    sourcePlatform: input.sourcePlatform,
    sourceOrderId: input.sourceOrderId ?? null,
    tier: input.tier ?? 'general',
    qrToken,
    raw: input.raw ? JSON.stringify(input.raw) : null,
  });

  void sendTicketEmailFor(attendeeId, input, qrToken).catch((err: unknown) => {
    console.error('[attendees] ticket email failed', err);
  });

  return { attendeeId, qrToken, created: true };
}

async function sendTicketEmailFor(
  attendeeId: string,
  input: AttendeeUpsertInput,
  qrToken: string,
): Promise<void> {
  const event = (
    await db.select().from(schema.mpEvents).where(eq(schema.mpEvents.id, input.eventId)).limit(1)
  )[0];
  if (!event) return;
  const publicBase = import.meta.env.PUBLIC_SITE_URL ?? 'https://www.model-pickleball.com';
  const name = `${input.firstName ?? ''} ${input.lastName ?? ''}`.trim() || null;
  await sendTicketEmail({
    toEmail: input.email,
    toName: name,
    eventTitle: event.title,
    eventDate: new Date(event.startsAt).toLocaleString(undefined, {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    tier: input.tier ?? 'general',
    qrToken,
    publicScanUrl: `${publicBase}/checkin/${qrToken}`,
  });
}
