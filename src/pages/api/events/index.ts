import { asc, inArray } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';
import { type APIRoute, json, serverError } from '~/lib/api/handler';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const rows = await db
      .select()
      .from(schema.mpEvents)
      .where(inArray(schema.mpEvents.status, ['announced', 'live']))
      .orderBy(asc(schema.mpEvents.startsAt));
    return json({ items: rows });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'query failed');
  }
};
