const API_BASE = import.meta.env.PUBLIC_API_BASE || 'http://localhost:3012';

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
  'model-registration': '/api/public/model-pickleball/registrations/model',
  agency: '/api/public/model-pickleball/registrations/agency',
  'brand-inquiry': '/api/public/model-pickleball/inquiries/brand',
  'sponsor-inquiry': '/api/public/model-pickleball/inquiries/sponsor',
  'media-credentials': '/api/public/model-pickleball/inquiries/media',
  'venue-inquiry': '/api/public/model-pickleball/inquiries/venue',
  newsletter: '/api/public/model-pickleball/newsletter',
  contact: '/api/public/model-pickleball/contact',
};

export async function submitForm<T extends Record<string, unknown>>(
  key: FormKey,
  payload: T,
  turnstileToken?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${API_BASE}${FORM_PATHS[key]}`, {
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
