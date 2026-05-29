// Shared helpers for the admin PATCH/DELETE endpoints. The handlers themselves
// are tiny — these utilities collapse the "load row, apply partial, persist"
// flow plus a generic JSON-or-form-or-querystring DELETE.

import type { APIRoute } from 'astro';
import { eq } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTableWithColumns } from 'drizzle-orm/sqlite-core';
import { db } from '~/lib/db/client';

export function methodOverride(request: Request, body: Record<string, unknown>): string {
  const headerOverride = request.headers.get('x-http-method-override');
  if (headerOverride) return headerOverride.toUpperCase();
  if (typeof body._method === 'string') return body._method.toUpperCase();
  return request.method.toUpperCase();
}

export async function deleteById<TTable extends SQLiteTableWithColumns<{ name: string; schema: undefined; columns: Record<string, SQLiteColumn<{ name: string; tableName: string; dataType: 'string'; columnType: 'SQLiteText'; data: string; driverParam: string; notNull: true; hasDefault: false; isPrimaryKey: true; isAutoincrement: false; hasRuntimeDefault: false; enumValues: undefined; baseColumn: never; identity: undefined; generated: undefined; }, object>>; dialect: 'sqlite'; }>>(
  table: TTable,
  id: string,
): Promise<void> {
  // simplified: callers pass eq() condition directly when types get hairy
  await db.delete(table as never).where(eq((table as never as { id: SQLiteColumn }).id, id));
}

export const noop: APIRoute = async () => new Response('not implemented', { status: 501 });
