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
import { newsletterSchema } from '~/lib/validators/forms';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const turnstileFail = await requireTurnstile(request);
  if (turnstileFail) return turnstileFail;
  const parsed = await parseJson(request, newsletterSchema);
  if (!parsed.ok) return parsed.response;
  const { email, source, consent_marketing } = parsed.value;
  const id = uuid();
  try {
    await db
      .insert(schema.newsletterSubscribers)
      .values({
        id,
        email,
        source: source ?? null,
        consentMarketing: consent_marketing ?? false,
        turnstileToken: turnstileTokenFromHeaders(request.headers),
      })
      .onConflictDoNothing();
  } catch (err) {
    return serverError(err instanceof Error ? err.message : 'insert failed');
  }
  return ok(id);
};
