import { z } from 'zod';
import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import { type APIRoute, json, parseJson } from '~/lib/api/handler';

export const prerender = false;

const bodySchema = z.object({
  appearance_id: z.string().nullable().optional(),
  session_id: z.string().min(1),
  kind: z.enum(['view', 'tap', 'add_to_cart', 'checkout_start', 'order_placed']),
  value_cents: z.number().int().optional(),
  raw: z.record(z.unknown()).optional(),
});

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseJson(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  await db.insert(schema.mpShoppingEvent).values({
    id,
    appearanceId: parsed.value.appearance_id ?? null,
    sessionId: parsed.value.session_id,
    kind: parsed.value.kind,
    valueCents: parsed.value.value_cents ?? null,
    raw: parsed.value.raw ? JSON.stringify(parsed.value.raw) : null,
  });
  return json({ ok: true, id });
};
