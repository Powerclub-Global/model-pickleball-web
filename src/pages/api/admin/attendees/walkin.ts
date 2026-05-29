import { z } from 'zod';
import { type APIRoute, json, parseBody } from '~/lib/api/handler';
import { upsertAttendee } from '~/lib/ticketing/attendees';

export const prerender = false;

const schema = z.object({
  event_id: z.string().min(1),
  email: z.string().email(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  phone: z.string().optional(),
  tier: z.enum(['general', 'vip', 'comp']).optional(),
});

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseBody(request, schema);
  if (!parsed.ok) return parsed.response;
  const result = await upsertAttendee({
    eventId: parsed.value.event_id,
    email: parsed.value.email,
    firstName: parsed.value.first_name ?? null,
    lastName: parsed.value.last_name ?? null,
    phone: parsed.value.phone ?? null,
    tier: parsed.value.tier,
    sourcePlatform: 'walkin',
  });
  return json({ ok: true, ...result });
};
