// Luma Calendar API webhook handler.
//
// Luma fires { event_type, data } where data carries the guest object.
// Signature: HMAC-SHA256(secret, rawBody) in the `x-luma-signature` header
// (only present on Plus plans). If LUMA_WEBHOOK_SECRET is unset, we accept
// unsigned payloads (dev mode).
//
// We match the inbound Luma event to an mp_event via mp_ticket_source.external_id.

import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json } from '~/lib/api/handler';
import { verifyHmacSha256 } from '~/lib/ticketing/signatures';
import { upsertAttendee } from '~/lib/ticketing/attendees';

export const prerender = false;

type LumaGuest = {
  email?: string;
  name?: string;
  phone_number?: string;
  ticket_type?: string;
  registration_id?: string;
};

type LumaPayload = {
  event_type?: 'guest.registered' | 'guest.checked_in' | 'guest.cancelled';
  data?: {
    event_api_id?: string;
    guest?: LumaGuest;
  };
};

function splitName(name: string | undefined): { firstName: string | null; lastName: string | null } {
  if (!name) return { firstName: null, lastName: null };
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: null };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  const secret = import.meta.env.LUMA_WEBHOOK_SECRET;

  if (secret) {
    const sig = request.headers.get('x-luma-signature') ?? '';
    const ok = await verifyHmacSha256({ secret, message: raw, expectedHex: sig });
    if (!ok) return json({ ok: false, error: 'invalid signature' }, 401);
  }

  let body: LumaPayload;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'invalid JSON' }, 400);
  }

  const externalEventId = body.data?.event_api_id;
  const guest = body.data?.guest;
  if (!externalEventId || !guest?.email) {
    return json({ ok: true, ignored: true, reason: 'missing event_api_id or guest.email' });
  }

  const source = (
    await db
      .select({ eventId: schema.mpTicketSource.eventId })
      .from(schema.mpTicketSource)
      .where(eq(schema.mpTicketSource.externalId, externalEventId))
      .limit(1)
  )[0];
  if (!source) {
    return json({ ok: true, ignored: true, reason: 'no matching mp_ticket_source row' });
  }

  const { firstName, lastName } = splitName(guest.name);
  const tier: 'vip' | 'general' = /vip/i.test(guest.ticket_type ?? '') ? 'vip' : 'general';

  const result = await upsertAttendee({
    eventId: source.eventId,
    email: guest.email,
    firstName,
    lastName,
    phone: guest.phone_number ?? null,
    sourcePlatform: 'luma',
    sourceOrderId: guest.registration_id ?? null,
    tier,
    raw: body,
  });

  if (body.event_type === 'guest.checked_in' && !body.data?.guest) {
    // edge case shouldn't happen; ignore
  }
  if (body.event_type === 'guest.checked_in') {
    await db
      .update(schema.mpAttendee)
      .set({ checkedInAt: Date.now() })
      .where(eq(schema.mpAttendee.id, result.attendeeId));
  }

  return json({ ok: true, attendee_id: result.attendeeId, created: result.created });
};
