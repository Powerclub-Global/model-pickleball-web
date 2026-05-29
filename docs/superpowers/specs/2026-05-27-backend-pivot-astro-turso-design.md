# Backend Pivot — Astro server endpoints + Turso

**Date**: 2026-05-27 (Wed)
**Owner**: Akshat
**Status**: Approved — implementation in progress on `feat/backend-pivot-astro-turso`

---

## 1. Context & motivation

The Tuesday plan placed Model Pickleball form/event/stream backends inside `pcg-cc-mcp` (PCG's dashboard repo). Auri (2026-05-27) ruled this out:

> Closing — Model Pickleball backend routes should not live in the PCG dashboard repo. Client project backend belongs in its own repo or within the model-pickleball-web deployment.

Two options were considered: (A) Astro server endpoints inside `model-pickleball-web`, or (B) a dedicated `model-pickleball-api` repo. **Option A wins** for single-repo / single-deploy simplicity and because it can ship Wednesday without standing up new infra. The marketing site is already on Vercel; adding the Vercel adapter + a few endpoints is a low-risk upgrade.

## 2. Stack

| Layer | Choice | Rationale |
|---|---|---|
| Server runtime | Astro 5 hybrid mode + `@astrojs/vercel` | Repo is already Astro 5 on Vercel. Hybrid keeps marketing pages static and renders only `/api/*` + `/live/[slug]` on demand |
| DB | **Turso** (libSQL / SQLite) | PR #76/#77 schemas port near 1:1 from SQLite. Free tier covers expected load. Edge-replicated reads pair with Vercel |
| ORM | **Drizzle ORM** + `drizzle-kit` | Type-safe, plays well with both libSQL and Postgres if we ever migrate. SQL migrations are first-class (no leaky abstraction) |
| Client | `@libsql/client` | HTTP/edge-compatible client; works in Vercel edge runtime if needed |
| Validation | `zod` (already installed) | Form components already use it client-side; reuse schemas server-side |

## 3. Layout

```
model-pickleball-web/
├── astro.config.mjs                          output: 'hybrid' + vercel adapter
├── drizzle.config.ts                         Drizzle Kit config
├── drizzle/                                  generated SQL migrations
│   └── 0000_<auto-named>.sql                drizzle-kit picks the filename
├── src/
│   ├── pages/
│   │   ├── api/
│   │   │   ├── newsletter.ts                 POST
│   │   │   ├── contact.ts                    POST
│   │   │   ├── register/
│   │   │   │   ├── model.ts                  POST
│   │   │   │   └── agency.ts                 POST
│   │   │   ├── inquiry/
│   │   │   │   ├── brand.ts                  POST
│   │   │   │   ├── sponsor.ts                POST
│   │   │   │   ├── media.ts                  POST
│   │   │   │   └── venue.ts                  POST
│   │   │   └── events/
│   │   │       ├── index.ts                  GET  (status IN ('announced','live'))
│   │   │       └── sponsors.ts               GET
│   │   └── live/[slug].astro                 NEW — HLS player page (skeleton)
│   ├── lib/
│   │   ├── db/
│   │   │   ├── client.ts                     libsql + drizzle init
│   │   │   └── schema.ts                     7 tables
│   │   ├── api.ts                            UPDATE — internal /api/* paths
│   │   ├── events.ts                         UPDATE — fetch from /api/events
│   │   └── validators/                       shared zod schemas
│   └── components/
│       ├── forms/*                           unchanged
│       └── live/HlsPlayer.tsx                NEW — client island
```

## 4. Schema

Seven tables in one initial migration. UUIDs are stored as `TEXT` (no more `BLOB` since we own the DB; no FK into `organizations` to honor). Timestamps as `INTEGER` (unix ms).

### Forms (from PR #76)

```sql
CREATE TABLE newsletter_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  source TEXT,                                -- 'tour' | 'partners' | 'media'
  consent_marketing INTEGER NOT NULL DEFAULT 0,
  turnstile_token TEXT,                       -- captured, not yet verified
  created_at INTEGER NOT NULL,
  UNIQUE (email, source)
);

CREATE TABLE mp_contact_submissions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT,
  message TEXT NOT NULL,
  turnstile_token TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE mp_registrations (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,                         -- 'model' | 'agency'
  payload TEXT NOT NULL,                      -- JSON
  email TEXT NOT NULL,
  turnstile_token TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE mp_inquiries (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,                         -- 'brand' | 'sponsor' | 'media' | 'venue'
  payload TEXT NOT NULL,                      -- JSON
  email TEXT NOT NULL,
  turnstile_token TEXT,
  created_at INTEGER NOT NULL
);
```

### Events (from PR #77)

```sql
CREATE TABLE mp_venues (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  region TEXT,
  capacity INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE mp_events (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,                  -- 'miami-2026-11-29'
  title TEXT NOT NULL,
  venue_id TEXT REFERENCES mp_venues(id),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER,
  status TEXT NOT NULL,                       -- draft|announced|live|completed|archived
  hero_image_url TEXT,
  ticket_url TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_mp_events_status_starts ON mp_events (status, starts_at);

CREATE TABLE mp_sponsors (
  id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES mp_events(id),
  name TEXT NOT NULL,
  tier TEXT NOT NULL,                         -- title|presenting|court|gifting
  logo_url TEXT,
  link_url TEXT,
  ordinal INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
```

### Streams (Wed prep — Wed-blocked features deferred)

```sql
CREATE TABLE mp_streams (
  id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES mp_events(id),
  provider TEXT NOT NULL,                     -- 'cloudflare' | 'mux'  (recommended: cloudflare)
  provider_input_id TEXT,                     -- CF live_input UID
  playback_url TEXT,                          -- HLS URL
  state TEXT NOT NULL,                        -- 'idle' | 'live' | 'ended'
  started_at INTEGER,
  ended_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE mp_tag_events (
  id TEXT PRIMARY KEY,
  stream_id TEXT NOT NULL REFERENCES mp_streams(id),
  occurred_at INTEGER NOT NULL,
  kind TEXT NOT NULL,                         -- 'product' | 'segment' | 'cta'
  payload TEXT NOT NULL                       -- JSON
);
CREATE INDEX idx_mp_tag_events_stream ON mp_tag_events (stream_id, occurred_at);
```

## 5. Endpoint contracts

### POST endpoints (8)

Request body shape matches what each `src/components/forms/*` component already submits. Response: `{ ok: true, id: string }` on 200, `{ ok: false, error: string }` with appropriate 4xx/5xx otherwise.

- `POST /api/newsletter` — `{ email, source, consent_marketing, turnstile_token? }`
- `POST /api/contact` — `{ name, email, subject?, message, turnstile_token? }`
- `POST /api/register/model` — `{ ...model fields, turnstile_token? }`
- `POST /api/register/agency` — `{ ...agency fields, turnstile_token? }`
- `POST /api/inquiry/{brand,sponsor,media,venue}` — `{ ...inquiry fields, turnstile_token? }`

### GET endpoints (2)

- `GET /api/events` — returns `{ items: [...] }` filtered to `status IN ('announced','live')`, ordered by `starts_at ASC`
- `GET /api/events/sponsors?event_slug=<slug>` — returns sponsors for the event, ordered by `ordinal`

## 6. Live stream skeleton

`src/pages/live/[slug].astro`:
- Resolves slug → `mp_events` row
- Reads `mp_streams` joined on `event_id` where `state IN ('live','idle')`
- If `state='live'`: renders `<HlsPlayer client:load src={playback_url} />`
- Else: renders an empty-state with next event date

`src/components/live/HlsPlayer.tsx` uses [hls.js](https://github.com/video-dev/hls.js) (peer dep added in task #6). No Cloudflare Stream API call yet — Q5 still pending Auri sign-off; the schema and page shape work for either Mux or CF Stream since both ultimately emit HLS URLs.

## 7. Tasks deferred (still blocked on Auri)

| Q | Item | Blocks |
|---|---|---|
| Q3 | Turnstile server-side verification | Form bot-proofing (columns present, verify call deferred) |
| Q5 | Cloudflare Stream vs Mux | Account provisioning, stream key handoff, RTMP smoke test |
| Q6 | Admin auth | `POST /api/admin/streams` (route shape defined but no handler this session) |
| Q7 | IG simulcast account / Meta-Verified status | Restream bridge config |
| Q8 | Stripe (PCG account vs Connect subaccount) | Future shopping flow — out of Wed scope |

## 8. Old PR/branch disposition

| Item | Action | Rationale |
|---|---|---|
| `pcg-cc-mcp` #76 | Close with explanation | Backend moved out of pcg-cc-mcp |
| `pcg-cc-mcp` #77 | Close with explanation | Same |
| This repo #3 | Close — re-open later with updated ARCHITECTURE.md | §0a Day-2 corrections were forms-first via pcg-cc-mcp; now invalid |
| This repo #5 | Close — Q1/Q2/Q4 obviated by owning our DB | Q3/Q5–Q9 remain valid; resurface in new doc |

## 9. Not in scope this session

- Touching `pcg-cc-mcp` code
- Provisioning a real Cloudflare Stream / Mux account
- Migrating data (no prod data — forms 404 in prod today)
- Vercel deploy config beyond installing the adapter
- Admin UI / auth
- Stripe / Shopify integration

## 10. Definition of Done

- [ ] `astro check && tsc --noEmit` passes
- [ ] `drizzle-kit generate` produces a migration in `drizzle/` matching this spec
- [ ] Migration applies cleanly to a local `.db` (`turso db shell` or `sqlite3`)
- [ ] Each of the 10 endpoints responds correctly to a hand-crafted curl (200 happy path, 4xx on invalid body)
- [ ] `src/lib/events.ts` loader fetches from `/api/events` end-to-end in `astro dev`
- [ ] `/live/[slug].astro` renders the empty state for a non-live event
- [ ] PR is **not** pushed (per user — wait for explicit go-ahead)
- [ ] Stale PRs (#76, #77, #3, #5) closed with explanatory comment
