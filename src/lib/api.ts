export type FormKey =
  | 'model-registration'
  | 'agency'
  | 'brand-inquiry'
  | 'sponsor-inquiry'
  | 'media-credentials'
  | 'venue-inquiry'
  | 'newsletter'
  | 'contact';

const FORM_PATHS: Record<FormKey, string> = {
  'model-registration': '/api/register/model',
  agency: '/api/register/agency',
  'brand-inquiry': '/api/inquiry/brand',
  'sponsor-inquiry': '/api/inquiry/sponsor',
  'media-credentials': '/api/inquiry/media',
  'venue-inquiry': '/api/inquiry/venue',
  newsletter: '/api/newsletter',
  contact: '/api/contact',
};

export async function submitForm<T extends Record<string, unknown>>(
  key: FormKey,
  payload: T,
  turnstileToken?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(FORM_PATHS[key], {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(turnstileToken ? { 'cf-turnstile-token': turnstileToken } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, error: text || `request failed (${res.status})` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'network error' };
  }
}
