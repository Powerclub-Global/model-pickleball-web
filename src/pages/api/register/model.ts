import { db, schema } from '~/lib/db/client';
import { uuid } from '~/lib/db/uuid';
import {
  type APIRoute,
  ok,
  parseJson,
  serverError,
  requireTurnstile,
  turnstileTokenFromHeaders,
} from '~/lib/api/handler';
import { modelRegistrationSchema } from '~/lib/validators/forms';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const turnstileFail = await requireTurnstile(request);
  if (turnstileFail) return turnstileFail;
  const parsed = await parseJson(request, modelRegistrationSchema);
  if (!parsed.ok) return parsed.response;
  const id = uuid();
  try {
    await db.insert(schema.mpRegistrations).values({
      id,
      kind: 'model',
      email: parsed.value.email,
      payload: JSON.stringify(parsed.value),
      turnstileToken: turnstileTokenFromHeaders(request.headers),
    });
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  return ok(id);
};
