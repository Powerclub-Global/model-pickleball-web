// Eventbrite webhook handler.
//
// Two modes:
//
// (1) Native Eventbrite webhook — config.action = 'order.placed' (etc.) and
//     api_url points at the order resource. We fetch it server-side using
//     EVENTBRITE_OAUTH_TOKEN to materialise attendee details.
//
// (2) Simplified passthrough — for testing and for connectors that already
//     materialised the order. Body shape: { event_id, attendees: [...] }.
//
// Signature: if EVENTBRITE_WEBHOOK_SECRET is set, verify
// HMAC-SHA256(secret, rawBody) against the X-Eventbrite-Signature header.

import { eq } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json } from '~/lib/api/handler';
import { verifyHmacSha256 } from '~/lib/ticketing/signatures';
import { upsertAttendee } from '~/lib/ticketing/attendees';

export const prerender = false;

type EventbriteAttendeeFlat = {
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  tier?: 'general' | 'vip' | 'comp';
  source_order_id?: string;
};

type PassthroughPayload = {
  event_id: string;
  attendees: EventbriteAttendeeFlat[];
};

type NativePayload = {
  api_url?: string;
  config?: { action?: string };
};

async function fetchOrderAttendees(apiUrl: string): Promise<{
  externalEventId: string;
  attendees: EventbriteAttendeeFlat[];
} | null> {
  const token = import.meta.env.EVENTBRITE_OAUTH_TOKEN;
  if (!token) return null;
  // /orders/:id?expand=attendees,event
  const res = await fetch(`${apiUrl}?expand=attendees,event`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const order = (await res.json()) as {
    event_id?: string;
    attendees?: Array<{
      profile?: {
        email?: string;
        first_name?: string;
        last_name?: string;
        cell_phone?: string;
      };
      order_id?: string;
      ticket_class_name?: string;
    }>;
  };
  const externalEventId = order.event_id ?? '';
  const attendees = (order.attendees ?? [])
    .filter((a) => a.profile?.email)
    .map((a) => ({
      email: a.profile!.email!,
      first_name: a.profile?.first_name,
      last_name: a.profile?.last_name,
      phone: a.profile?.cell_phone,
      tier: /vip/i.test(a.ticket_class_name ?? '') ? ('vip' as const) : ('general' as const),
      source_order_id: a.order_id,
    }));
  return { externalEventId, attendees };
}

export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  const secret = import.meta.env.EVENTBRITE_WEBHOOK_SECRET;

  if (secret) {
    const sig = request.headers.get('x-eventbrite-signature') ?? '';
    const ok = await verifyHmacSha256({ secret, message: raw, expectedHex: sig });
    if (!ok) return json({ ok: false, error: 'invalid signature' }, 401);
  }

  let body: PassthroughPayload | NativePayload;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'invalid JSON' }, 400);
  }

  // (1) Native Eventbrite webhook
  if ('api_url' in body && body.api_url) {
    const order = await fetchOrderAttendees(body.api_url);
    if (!order) {
      return json(
        { ok: true, ignored: true, reason: 'EVENTBRITE_OAUTH_TOKEN not set or order fetch failed' },
        202,
      );
    }
    const source = (
      await db
        .select({ eventId: schema.mpTicketSource.eventId })
        .from(schema.mpTicketSource)
        .where(eq(schema.mpTicketSource.externalId, order.externalEventId))
        .limit(1)
    )[0];
    if (!source) {
      return json({ ok: true, ignored: true, reason: 'no matching mp_ticket_source row' });
    }
    let created = 0;
    let updated = 0;
    for (const a of order.attendees) {
      const r = await upsertAttendee({
        eventId: source.eventId,
        email: a.email,
        firstName: a.first_name ?? null,
        lastName: a.last_name ?? null,
        phone: a.phone ?? null,
        tier: a.tier,
        sourcePlatform: 'eventbrite',
        sourceOrderId: a.source_order_id,
        raw: a,
      });
      r.created ? created++ : updated++;
    }
    return json({ ok: true, created, updated });
  }

  // (2) Passthrough
  if ('event_id' in body && Array.isArray(body.attendees)) {
    let created = 0;
    let updated = 0;
    for (const a of body.attendees) {
      const r = await upsertAttendee({
        eventId: body.event_id,
        email: a.email,
        firstName: a.first_name ?? null,
        lastName: a.last_name ?? null,
        phone: a.phone ?? null,
        tier: a.tier,
        sourcePlatform: 'eventbrite',
        sourceOrderId: a.source_order_id,
        raw: a,
      });
      r.created ? created++ : updated++;
    }
    return json({ ok: true, created, updated });
  }

  return json({ ok: true, ignored: true, reason: 'unknown payload shape' });
};
