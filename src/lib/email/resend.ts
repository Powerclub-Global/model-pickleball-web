// Resend wrapper. Fails open (logs only) if RESEND_API_KEY is missing —
// this lets webhook ingestion keep working in dev/test even without email.

import { Resend } from 'resend';
import QRCode from 'qrcode';

let cached: Resend | null = null;
function client(): Resend | null {
  if (cached) return cached;
  const key = import.meta.env.RESEND_API_KEY;
  if (!key) return null;
  cached = new Resend(key);
  return cached;
}

export type TicketEmailInput = {
  toEmail: string;
  toName: string | null;
  eventTitle: string;
  eventDate: string;
  tier: string;
  qrToken: string;
  publicScanUrl: string;
};

const FROM_DEFAULT = 'Model Pickleball <tickets@model-pickleball.com>';

export async function sendTicketEmail(input: TicketEmailInput): Promise<
  | { ok: true; sent: boolean; messageId: string | null }
  | { ok: false; error: string }
> {
  const resend = client();
  if (!resend) {
    console.log('[resend] RESEND_API_KEY unset — skipping ticket email to', input.toEmail);
    return { ok: true, sent: false, messageId: null };
  }

  let qrDataUrl: string;
  try {
    qrDataUrl = await QRCode.toDataURL(input.publicScanUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 256,
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'qr generation failed' };
  }

  const from = import.meta.env.RESEND_FROM ?? FROM_DEFAULT;
  const name = input.toName ?? input.toEmail;

  const html = `<!doctype html>
<html>
  <body style="font-family: ui-sans-serif, system-ui, sans-serif; background: #0a0a0a; color: #fff; padding: 24px;">
    <div style="max-width: 520px; margin: 0 auto; background: #18181b; border-radius: 12px; padding: 28px; border: 1px solid rgba(255,255,255,0.08);">
      <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: rgba(255,255,255,0.4); margin: 0;">Your ticket</p>
      <h1 style="margin: 4px 0 16px; font-size: 22px;">${input.eventTitle}</h1>
      <p style="color: rgba(255,255,255,0.7); margin: 0 0 4px;">${input.eventDate}</p>
      <p style="color: rgba(255,255,255,0.5); font-size: 13px; margin: 0 0 24px; text-transform: uppercase; letter-spacing: 1px;">${input.tier} · ${name}</p>
      <div style="text-align: center; background: #fff; padding: 16px; border-radius: 8px;">
        <img src="${qrDataUrl}" alt="QR" style="width: 220px; height: 220px; display: block; margin: 0 auto;" />
      </div>
      <p style="color: rgba(255,255,255,0.5); font-size: 12px; text-align: center; margin: 16px 0 0;">
        Show this at the door. Token: <code style="font-family: monospace;">${input.qrToken}</code>
      </p>
    </div>
  </body>
</html>`;

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: input.toEmail,
      subject: `Your ticket — ${input.eventTitle}`,
      html,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, sent: true, messageId: data?.id ?? null };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'send failed' };
  }
}
