import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseBody, serverError } from '~/lib/api/handler';

export const prerender = false;

const createSchema = z.object({
  event_id: z.string().min(1),
  name: z.string().min(1),
  tier: z.enum(['title', 'presenting', 'court', 'gifting']),
  logo_url: z.string().url().or(z.literal('')).optional(),
  link_url: z.string().url().or(z.literal('')).optional(),
  ordinal: z.coerce.number().int().min(0).default(0),
});

export const POST: APIRoute = async ({ request, redirect }) => {
  const parsed = await parseBody(request, createSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpSponsors).values({
      id,
      eventId: parsed.value.event_id,
      name: parsed.value.name,
      tier: parsed.value.tier,
      logoUrl: parsed.value.logo_url || null,
      linkUrl: parsed.value.link_url || null,
      ordinal: parsed.value.ordinal,
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: true, id });
  }
  return redirect('/admin/sponsors', 303);
};
