// Multipart CSV upload — used for Partiful (no webhook) and other manual imports.
//
// Expected CSV columns (case-insensitive, order-independent):
//   email (required), first_name OR name, last_name (optional), phone (optional),
//   tier (optional: general/vip/comp; default general)
//
// Form fields: event_id (required), platform (optional, default 'partiful')

import { db, schema } from '~/lib/db/client';
import { eq } from 'drizzle-orm';
import { type APIRoute, badRequest, json, serverError } from '~/lib/api/handler';
import { upsertAttendee } from '~/lib/ticketing/attendees';

export const prerender = false;

function parseCsv(text: string): Record<string, string>[] {
  // Minimal RFC-4180-ish parser: handles quoted fields with commas.
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      // skip
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1)
    .filter((r) => r.some((c) => c.trim()))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export const POST: APIRoute = async ({ request }) => {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest('multipart/form-data body required');
  }
  const eventId = formData.get('event_id');
  const platformRaw = formData.get('platform');
  const file = formData.get('file');

  if (typeof eventId !== 'string' || !eventId) return badRequest('event_id required');
  if (!(file instanceof Blob)) return badRequest('file required');

  const event = (
    await db.select().from(schema.mpEvents).where(eq(schema.mpEvents.id, eventId)).limit(1)
  )[0];
  if (!event) return badRequest('event not found');

  const platform: 'partiful' | 'eventbrite' | 'luma' | 'walkin' | 'manual' =
    platformRaw === 'eventbrite' ||
    platformRaw === 'luma' ||
    platformRaw === 'partiful' ||
    platformRaw === 'manual'
      ? platformRaw
      : 'partiful';

  let text: string;
  try {
    text = await file.text();
  } catch {
    return badRequest('failed to read file');
  }

  const rows = parseCsv(text);
  let created = 0;
  let updated = 0;
  let skipped = 0;
  for (const row of rows) {
    const email = row.email;
    if (!email) {
      skipped++;
      continue;
    }
    const name = row.name ?? '';
    const [firstFromName = '', ...rest] = name.split(/\s+/);
    const firstName = row.first_name || firstFromName || null;
    const lastName = row.last_name || rest.join(' ') || null;
    const tierRaw = (row.tier ?? '').toLowerCase();
    const tier: 'general' | 'vip' | 'comp' =
      tierRaw === 'vip' || tierRaw === 'comp' ? tierRaw : 'general';
    try {
      const r = await upsertAttendee({
        eventId,
        email,
        firstName,
        lastName,
        phone: row.phone || null,
        tier,
        sourcePlatform: platform,
        raw: row,
      });
      r.created ? created++ : updated++;
    } catch (err) {
      return serverError(err instanceof Error ? err.message : 'insert failed');
    }
  }

  return json({ ok: true, created, updated, skipped, total: rows.length });
};
