// Generic HMAC-SHA256 signature verification used by ticketing webhooks.
//
// Eventbrite and Luma have slightly different header formats. Each handler
// extracts the signature header, then calls verifyHmacSha256() with the
// canonical string the vendor signs.

export async function verifyHmacSha256(opts: {
  secret: string;
  message: string;
  expectedHex: string;
}): Promise<boolean> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(opts.secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(opts.message));
  const computed = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  if (computed.length !== opts.expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ opts.expectedHex.toLowerCase().charCodeAt(i);
  }
  return diff === 0;
}
