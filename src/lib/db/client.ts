import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema';

const url = import.meta.env.TURSO_DB_URL ?? 'file:./local.db';
const authToken = import.meta.env.TURSO_AUTH_TOKEN;

export const libsql = createClient({ url, authToken });
export const db = drizzle(libsql, { schema });

export { schema };
