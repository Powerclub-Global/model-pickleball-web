#!/usr/bin/env node
/**
 * Creates a new Cloudflare Stream Live Input for Model Pickleball using
 * the CF_API_TOKEN and CF_ACCOUNT_ID from ~/.cf_stream.env (or the local
 * env if you've already pulled .env.local).
 *
 * Outputs the new UID, RTMPS push URL, and HLS playback URL, then prints
 * the env var lines you should paste into .env.local + Vercel.
 *
 * Usage:
 *   pnpm dlx tsx scripts/provision-cf-live-input.mjs
 *   # or with a custom name:
 *   CF_INPUT_NAME="Model Pickleball — Sip & Pickle Wynwood 2026-05-24" \
 *     node scripts/provision-cf-live-input.mjs
 */

import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

function loadEnv() {
  // Prefer ~/.cf_stream.env (set up during FFE Phase 1) then fall back to .env.local
  const sources = [
    join(homedir(), ".cf_stream.env"),
    join(process.cwd(), ".env.local"),
  ];
  for (const path of sources) {
    if (!existsSync(path)) continue;
    const content = readFileSync(path, "utf8");
    for (const line of content.split("\n")) {
      const m = line.match(/^\s*export\s+([A-Z_]+)=(.+?)\s*$/) || line.match(/^\s*([A-Z_]+)=(.+?)\s*$/);
      if (!m) continue;
      const [, key, raw] = m;
      const value = raw.replace(/^['"]|['"]$/g, "");
      if (!process.env[key]) process.env[key] = value;
    }
  }
}

loadEnv();

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const inputName =
  process.env.CF_INPUT_NAME ?? "Model Pickleball — main";

if (!token || !accountId) {
  console.error(
    "Missing CF_API_TOKEN or CF_ACCOUNT_ID. Check ~/.cf_stream.env or .env.local."
  );
  process.exit(1);
}

const body = {
  meta: { name: inputName },
  recording: {
    mode: "automatic", // every session produces a VOD
    requireSignedURLs: false,
  },
  defaultCreator: "model-pickleball",
};

const res = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/live_inputs`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }
);

const json = await res.json();
if (!res.ok || !json.success) {
  console.error("Cloudflare API failed:", JSON.stringify(json, null, 2));
  process.exit(1);
}

const input = json.result;
const uid = input.uid;
const customerCode = input.uid; // playback uses uid; customer subdomain comes from /accounts/.../stream/keys
// Cloudflare doesn't return the customer subdomain on this call — pull it
// from the existing FFE config or from the dashboard. We'll print a hint.

console.log("\n✓ Created Live Input");
console.log("  Name:       ", inputName);
console.log("  UID:        ", uid);
console.log("  RTMPS URL:  ", input.rtmps?.url);
console.log("  Stream key: ", input.rtmps?.streamKey);
console.log("\n--- Paste into .env.local (and `vercel env add` for prod) ---");
console.log(`CF_STREAM_LIVE_INPUT_ID=${uid}`);
console.log(
  `# PUBLIC_CF_STREAM_CUSTOMER_SUBDOMAIN should match your existing Cloudflare`
);
console.log(
  `# Stream customer subdomain (same one used by FFE: customer-pgpql92xumpqnyup.cloudflarestream.com)`
);
console.log("\nHLS playback URL pattern:");
console.log(
  `  https://<customer-subdomain>/${uid}/manifest/video.m3u8`
);
console.log("Hosted iframe pattern:");
console.log(
  `  https://<customer-subdomain>/${uid}/iframe`
);
console.log("");
