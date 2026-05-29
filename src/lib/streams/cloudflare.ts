// Typed client for Cloudflare Stream Live Inputs.
// Docs: https://developers.cloudflare.com/api/operations/stream-live-inputs-list-live-inputs
//
// Env required:
//   CLOUDFLARE_ACCOUNT_ID
//   CLOUDFLARE_STREAM_API_TOKEN  (scope: Stream:Edit)

export class CloudflareStreamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly cfErrors?: unknown,
  ) {
    super(message);
    this.name = 'CloudflareStreamError';
  }
}

export class CloudflareStreamNotConfiguredError extends Error {
  constructor() {
    super('CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_STREAM_API_TOKEN not set');
    this.name = 'CloudflareStreamNotConfiguredError';
  }
}

type CreateLiveInputOptions = {
  /** Used as the CF input meta.name — surface this to operators */
  name: string;
  /** 'automatic' = record every broadcast as a VOD asset */
  recordingMode?: 'automatic' | 'off';
};

export type CloudflareLiveInput = {
  uid: string;
  rtmps: { url: string; streamKey: string };
  rtmpsPlayback: { url: string; streamKey: string };
  srt: { url: string; streamId: string; passphrase: string };
  srtPlayback: { url: string; streamId: string; passphrase: string };
  webRTC: { url: string };
  webRTCPlayback: { url: string };
  /** HLS .m3u8 manifest URL — what the player consumes */
  playback: { hls: string; dash: string };
  meta: Record<string, unknown>;
  created: string;
  modified: string;
  status: { current: { state: string } } | null;
};

type CfApiResponse<T> = {
  success: boolean;
  errors: Array<{ code: number; message: string }>;
  messages: unknown[];
  result: T;
};

function getConfig() {
  const accountId = import.meta.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = import.meta.env.CLOUDFLARE_STREAM_API_TOKEN;
  if (!accountId || !apiToken) throw new CloudflareStreamNotConfiguredError();
  return { accountId, apiToken };
}

async function cfFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { accountId, apiToken } = getConfig();
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      authorization: `Bearer ${apiToken}`,
      'content-type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => null)) as CfApiResponse<T> | null;
  if (!res.ok || !body?.success) {
    throw new CloudflareStreamError(
      body?.errors?.[0]?.message ?? `Cloudflare API ${res.status}`,
      res.status,
      body?.errors,
    );
  }
  return body.result;
}

export async function createLiveInput(opts: CreateLiveInputOptions): Promise<CloudflareLiveInput> {
  return cfFetch<CloudflareLiveInput>('/stream/live_inputs', {
    method: 'POST',
    body: JSON.stringify({
      meta: { name: opts.name },
      recording: { mode: opts.recordingMode ?? 'automatic' },
      defaultCreator: 'model-pickleball',
    }),
  });
}

export async function getLiveInput(uid: string): Promise<CloudflareLiveInput> {
  return cfFetch<CloudflareLiveInput>(`/stream/live_inputs/${uid}`);
}

export async function deleteLiveInput(uid: string): Promise<void> {
  await cfFetch<unknown>(`/stream/live_inputs/${uid}`, { method: 'DELETE' });
}

export type CloudflareSimulcastOutput = {
  uid: string;
  url: string;
  streamKey: string;
  enabled: boolean;
};

export async function listSimulcastOutputs(uid: string): Promise<CloudflareSimulcastOutput[]> {
  return cfFetch<CloudflareSimulcastOutput[]>(`/stream/live_inputs/${uid}/outputs`);
}

export async function createSimulcastOutput(
  uid: string,
  body: { url: string; streamKey: string },
): Promise<CloudflareSimulcastOutput> {
  return cfFetch<CloudflareSimulcastOutput>(`/stream/live_inputs/${uid}/outputs`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function deleteSimulcastOutput(uid: string, outputUid: string): Promise<void> {
  await cfFetch<unknown>(`/stream/live_inputs/${uid}/outputs/${outputUid}`, {
    method: 'DELETE',
  });
}

/**
 * Verify a Cloudflare Stream webhook signature.
 * Header format: `time=<unix>,sig1=<hex hmac sha256 of "time.body">`
 * The body MUST be the raw request body string (not re-stringified JSON).
 */
export async function verifyWebhookSignature(opts: {
  signatureHeader: string | null;
  body: string;
  secret: string;
  /** Default 5min tolerance */
  toleranceSeconds?: number;
}): Promise<boolean> {
  if (!opts.signatureHeader) return false;
  const parts = Object.fromEntries(
    opts.signatureHeader.split(',').map((p) => {
      const [k, v] = p.split('=');
      return [k.trim(), (v ?? '').trim()];
    }),
  ) as { time?: string; sig1?: string };
  if (!parts.time || !parts.sig1) return false;

  const timestamp = Number(parts.time);
  if (!Number.isFinite(timestamp)) return false;
  const skew = Math.abs(Date.now() / 1000 - timestamp);
  if (skew > (opts.toleranceSeconds ?? 300)) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(opts.secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${parts.time}.${opts.body}`));
  const expectedHex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  // constant-time compare
  if (expectedHex.length !== parts.sig1.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ parts.sig1.charCodeAt(i);
  }
  return diff === 0;
}
