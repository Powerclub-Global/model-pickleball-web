import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import {
  type APIRoute,
  ok,
  parseJson,
  serverError,
  turnstileTokenFromHeaders,
} from '~/lib/api/handler';
import { brandInquirySchema } from '~/lib/validators/forms';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseJson(request, brandInquirySchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpInquiries).values({
      id,
      kind: 'sponsor',
      email: parsed.value.email,
      payload: JSON.stringify(parsed.value),
      turnstileToken: turnstileTokenFromHeaders(request.headers),
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  return ok(id);
};
