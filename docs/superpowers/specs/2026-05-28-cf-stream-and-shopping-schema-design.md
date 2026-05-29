# Track A + B — Cloudflare Stream wiring + Shopping schema

**Date**: 2026-05-28 (Thu)
**Owner**: Akshat
**Branch**: `feat/cf-stream-and-shopping-schema` (stacked on `feat/backend-pivot-astro-turso` / PR #6)
**Status**: Approved — implementation in progress

---

## 1. Context

Auri confirmed Q5: we use **Cloudflare Stream**. This spec covers two tracks of Phase 1 → Phase 2 work that are now unblocked:

- **Track A** — wire real Cloudflare Stream Live Inputs into the system so an admin can spin one up, get a stream key, and the `/live/[slug]` page renders the live playback when the encoder connects
- **Track B** — add the database schema for the live-shopping engine (brands, models, collections, pieces, looks, piece appearances) so the operator console and viewer overlay (next session) have something to write/read

Q6 (admin auth) is still pending. Admin routes ship behind a `TODO: gate with auth (Q6)` comment for this PR.

## 2. Scope

### In scope
- Cloudflare Stream API client (`src/lib/streams/cloudflare.ts`)
- `POST /api/admin/streams` — provision a Live Input on CF + insert `mp_streams` row
- `GET  /api/admin/streams/:id` — return current state
- `DELETE /api/admin/streams/:id` — revoke on CF + delete row
- `POST /api/webhooks/cloudflare-stream` — HMAC-verified webhook handler for `live_input.{connected,disconnected,errored}`
- 7 new tables for the shopping engine
- Env vars added to `.env.example`
- Local validation (curl admin POST against CF sandbox if creds present; mock webhook events otherwise)

### Out of scope (next sessions)
- Admin UI to call the streams endpoints (no operator console yet)
- Viewer overlay (consumes `mp_piece_appearance` — schema lands here, UI later)
- Shopify Storefront API integration
- Cart + checkout
- Simulcast targets (CF supports YT/FB/Twitch/Twitter natively; IG/TikTok need Restream — both deferred)
- VOD pipeline (CF auto-records; we'll wire VOD asset surfacing later)
- Real-time push to viewers — when overlay lands, will use polling

## 3. Track A — Cloudflare Stream wiring

### 3.1 API client (`src/lib/streams/cloudflare.ts`)

Thin typed wrapper around two CF endpoints:

```ts
POST   /accounts/:account_id/stream/live_inputs
GET    /accounts/:account_id/stream/live_inputs/:uid
DELETE /accounts/:account_id/stream/live_inputs/:uid
```

Reads `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_STREAM_API_TOKEN` from env. Auth via `Authorization: Bearer <token>`. The client throws on non-2xx with the CF error code mapped to a typed error.

`createLiveInput()` returns:
- `uid` — store as `mp_streams.provider_input_id`
- `rtmps.streamKey` — sensitive, return to caller (the admin starting the stream) but **don't log**
- `playback.hls` — the `.m3u8` manifest URL → store as `mp_streams.playback_url`

Note: CF playback URL format is `https://customer-<CODE>.cloudflarestream.com/<UID>/manifest/video.m3u8` where `<CODE>` is account-specific. The API returns this URL directly — we don't construct it ourselves.

### 3.2 Admin endpoints

`POST /api/admin/streams`

Body:
```json
{ "event_id": "uuid", "provider": "cloudflare" }
```

Behavior:
1. Calls `createLiveInput({ recording: { mode: 'automatic' }, meta: { name: <event.slug> } })`
2. Inserts `mp_streams` row: `provider='cloudflare'`, `provider_input_id`, `playback_url`, `state='idle'`
3. Returns `{ ok, id, rtmps: { url, streamKey } }` — the encoder operator needs these

`GET /api/admin/streams/:id`
- Returns the row plus a refreshed CF status (calls `getLiveInput` to detect drift)

`DELETE /api/admin/streams/:id`
- Calls CF `deleteLiveInput(provider_input_id)`, then deletes the row

All three currently have `TODO: gate with auth (Q6)` at the top. Acceptable for the dev cycle; **must not deploy to prod without auth**.

### 3.3 Webhook handler

`POST /api/webhooks/cloudflare-stream`

CF live-stream webhooks fire 3 events: `live_input.connected`, `live_input.disconnected`, `live_input.errored`.

Verification: HMAC-SHA256 over `${timestamp}.${rawBody}` with the signing secret. Signing secret comes from env var `CLOUDFLARE_STREAM_WEBHOOK_SECRET` (set when subscribing the webhook in CF dashboard).

Handlers:
- `live_input.connected` → `state='live'`, `started_at = now()`
- `live_input.disconnected` → `state='ended'`, `ended_at = now()`
- `live_input.errored` → log error, leave state as-is (operator inspects)

**Caveat**: CF's public docs are explicit about webhook signing for VOD but quieter on live-event signing. We assume the same scheme; will adjust if the first real event payload shows otherwise.

### 3.4 `/live/[slug].astro` — no code changes

The existing page already:
- Resolves the event by slug
- Looks up `mp_streams` joined on `event_id` where `state IN ('live','idle')`
- Renders `<HlsPlayer client:load src={playback_url} />` when `state='live'` and `playback_url` present
- Renders empty state otherwise

Once a real CF Live Input is provisioned and the encoder connects, the webhook flips `state='live'` and the page renders the live HLS feed on next load. **No template change needed**, only the underlying data.

We'll verify this end-to-end by simulating the connected webhook against a seeded row in local validation.

## 4. Track B — Shopping schema

Seven new tables added to `src/lib/db/schema.ts`, faithful to `ARCHITECTURE.md §9`. All `id` columns are TEXT UUIDs to stay consistent with Phase 1 schema.

| Table | Purpose | Notable cols |
|---|---|---|
| `mp_brand` | Brand entities | `shopify_domain`, `shopify_storefront_token`, `tier` |
| `mp_model` | Model roster | `measurements` (JSON), `socials` (JSON), `social_stats` (JSON), `availability` (JSON), `status` enum |
| `mp_collection` | A brand's drop for a given event | FK to `mp_brand`, `mp_events` |
| `mp_piece` | Individual SKU within a collection | FK to `mp_collection`, `shopify_product_id`, `shopify_variant_id`, `price_cents` |
| `mp_look` | An on-stage outfit (model + ordinal) | FK to `mp_events`, `mp_model` |
| `mp_look_piece` | Junction — which pieces compose a look | composite PK `(look_id, piece_id)` |
| `mp_piece_appearance` | **Atomic shoppable unit** — bind piece+model to a stream time range | FK to `mp_streams`, `mp_look`, `mp_piece`, `mp_model`; `started_at`, `ended_at`, `vod_start_ms`, `vod_end_ms` |

Indexes:
- `mp_piece_appearance (stream_id, started_at desc)` — viewer overlay's lookup key
- `mp_collection (brand_id)` and `mp_collection (event_id)` for joins
- `mp_look (event_id, ordinal)` for run-of-show ordering

Deferred to next session (Phase 2 W6):
- `mp_shopping_event` (view / tap / add_to_cart / checkout_start / order_placed) — added when the cart UI lands

## 5. Env vars (added to `.env.example`)

```
# Cloudflare Stream
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_STREAM_API_TOKEN=
CLOUDFLARE_STREAM_WEBHOOK_SECRET=
```

`CLOUDFLARE_STREAM_API_TOKEN` requires the `Stream:Edit` permission scope. Generated from CF Dashboard → My Profile → API Tokens.

## 6. Definition of Done

- [ ] 7 new tables in schema; `drizzle-kit generate` produces a clean 2nd migration
- [ ] Both migrations apply to a scratch DB without error
- [ ] `pnpm check` — 0 errors
- [ ] `src/lib/streams/cloudflare.ts` builds; functions properly typed
- [ ] `POST /api/admin/streams` returns `{ ok, id, rtmps: { url, streamKey } }` against a real CF account (or a clear `503: CF_NOT_CONFIGURED` error if env vars missing)
- [ ] `POST /api/webhooks/cloudflare-stream` — signature mismatch returns 401; valid `live_input.connected` payload flips `state='live'`
- [ ] `/live/[slug].astro` renders HlsPlayer when a seeded `mp_streams.state='live'` row exists
- [ ] Commit made; **not pushed** until user says go

## 7. Not in this PR — explicit list

These are deliberately out of scope; see `docs/OPEN-QUESTIONS-FOR-AURI.md` for the full backlog:

- Admin auth wiring (Q6)
- Turnstile verification (Q3)
- Simulcast configuration to YT/IG/TikTok (Q7)
- Shopify Storefront API integration
- Operator console UI
- Viewer overlay (look pill + sliding products panel)
- Cart + Shopify checkout handoff
- Stripe (Q8)
- Real CF Stream account provisioning (Q-INFRA-1 — who owns the account)

## 8. Risk notes

- **No auth on admin routes** — temporary. Anyone with the URL can mint a CF Live Input, which costs $5/1000 min recorded. Mitigation: don't deploy this PR to prod until Q6 lands, OR add a stopgap env-var basic-auth check before deploy.
- **Webhook signing scheme assumption** — CF's docs don't explicitly cover signing for live-input webhooks. If the first real event fails verification, we adjust the canonical-string format and ship a follow-up.
- **CF Stream account billing** — Q-INFRA-1 unresolved. Code works with any valid token; if billing isn't sorted, requests will succeed against a personal account and burn personal credits. Don't run real streams until billing owner confirmed.
