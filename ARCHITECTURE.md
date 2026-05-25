# Model Pickleball — Full Architecture Plan & Implementation Roadmap

**Status**: Draft v1.1 — 2026-05-25 (corrected after Day-1 discovery, see §0a)
**Owner**: Auri (planning) → Akshat (execution)
**Repository**: `Powerclub-Global/model-pickleball-web`
**Target domain**: `www.model-pickleball.com`
**Companion backend**: `pcg-cc-mcp` (Rust/Axum) on the `feature/lux-creator-studio` branch

---

## 0a. Discovery — Day 1 corrections (2026-05-25)

This section overrides specific claims in the original v1 draft. Read this before the rest of the document — several premises in §1, §2, §4, and §11 were factually wrong.

### Verified facts (from cloning + reading `pcg-cc-mcp` at `feature/lux-creator-studio`)

1. **Database engine is SQLite, not Postgres.** Existing migrations use `BLOB PRIMARY KEY DEFAULT (randomblob(16))` for ids, `TEXT NOT NULL DEFAULT (datetime('now','subsec'))` for timestamps, and `TEXT` for JSON-ish data. There is no `uuid`, `jsonb`, or `timestamptz` available. Every schema in §4 needs to be translated to those primitives before it can ship.
2. **Tenancy is `organization_id`, not `client_id`.** Existing tables use `organization_id BLOB REFERENCES organizations(id)`. A `clients` table exists (CRM-side: an org's clients), but it is not the tenancy boundary. The `PUBLIC_FUSION_CLIENT_ID` in `.env.example` is therefore a CRM `clients.id`, not the tenancy key. **Decision needed from Auri**: do MP tables hang off `organization_id` (the PCG ops org), `client_id` (the Fusion CRM client), or both?
3. **No Model Pickleball code exists in `pcg-cc-mcp` yet.** Zero `.rs` files reference `model_pickleball` or `model-pickleball`. Zero migrations contain "pickle". The `feature/lux-creator-studio` branch is about Lux **deck-authoring**, not pickleball. The README of `model-pickleball-web` references `20260417000000_model_pickleball_ops.sql` and `public_model_pickleball.rs` — **neither file exists on any branch**.
4. **The 8 form endpoints the frontend POSTs to do not exist.** There are no `/api/public/*` routes in `pcg-cc-mcp` at all. The live site's forms (`/contact`, `/for-models`, `/newsletter`, etc.) post into a 404 today.
5. **No `events`, `venues`, `sponsors`, `inquiries`, `registrations`, or `newsletter` tables exist.** The claim in §4.1 that these "already exist" was incorrect.

### Implications for the plan

- **§4 schemas are conceptual until translated.** Final SQL is SQLite-flavoured. UUID → BLOB(16). jsonb → TEXT (JSON validated in application layer, indexed via expression indexes if needed). timestamptz → TEXT (`datetime('now','subsec')` default). GIN indexes don't exist; we use expression or partial indexes.
- **Sprint 1 scope is bigger than the original §11 directive implied.** "Add 3 tables + 2 GETs" was the visible work; the hidden work is the entire MP module — at minimum the 8 form-submission endpoints the frontend already depends on. Without those the marketing site cannot ship.
- **The original §11 Mon–Tue tasks are blocked** on the tenancy decision (point 2) and on someone scoping the form-endpoints-first vs events-first question. Wed–Thu remains blocked on the 4 decisions originally listed.

### What was already done before discovery

- Frontend refactor of `src/lib/events.ts` → split into `events.ts` + `events.bootstrap.ts`, env-gated API loader with bootstrap fallback. Build green. **No backend dependency.** Safe to merge regardless of how the backend questions resolve.

### Day-2 corrections (2026-05-26) — pcg-cc-mcp convention discovery

After reading `pcg-cc-mcp/CLAUDE.md` and `.claude/rules/{git-workflow,database}.md`, several points above need refinement:

1. **UUIDs are TEXT, not BLOB(16) for new tables.** `.claude/rules/database.md` says: "New columns: use TEXT format for UUIDs." Only legacy tables (`users.id`, `project_members.user_id`, `organization_members.user_id`) still use BLOB. New MP tables must use `id TEXT PRIMARY KEY`. The `DbUuid` type decodes both transparently but encodes as TEXT.
2. **Migration filename uses today's date, not future.** Convention: `YYYYMMDDhhmmss_description.sql`. Today's MP core migration = `20260526000000_model_pickleball_core.sql`, kept in `crates/db/migrations/`.
3. **Status / tier enums use CHECK constraints, not application-layer validation.** Pattern: `status TEXT NOT NULL CHECK (status IN ('draft','announced','live','completed','archived'))`.
4. **Every FK column gets an explicit index.** Convention from database.md: "Add indexes for ALL foreign key columns and frequently-queried fields."
5. **Soft delete is the default for delete-able rows.** `deleted_at TEXT` nullable column; all SELECTs must filter `WHERE deleted_at IS NULL`.
6. **After any migration is added, regenerate the SQLx cache:** `flox activate -- cargo sqlx prepare --workspace`, then commit the `.sqlx/` directory.
7. **All build/check commands run inside flox.** Wrap with `flox activate --` (or be inside a `flox activate` shell). Affects every command in the §11 directive.

The translation table in the "Implications" bullet above is therefore corrected: **UUID → TEXT** (not BLOB(16)), and migrations must follow pcg-cc-mcp's own filename + cache-regeneration workflow.

A first-draft SQLite schema for the §4.1 core tables is in `docs/schema-draft-phase1.sql` — ready for Auri's red pen.

---

## 0. Executive Summary

Today the repo is a **static Astro 5 marketing site**: 16 routes, 7 forms posting to `pcg-cc-mcp`, a hardcoded tour calendar, and a hardcoded sponsor wall. There is no live streaming, no commerce, no admin panel, and no ticket-system integration. The brief is to evolve it — without throwing away what works — into the **flagship live-shopping engine for PCG**: a property where every Model Pickleball stop streams to the site and major social platforms, viewers tap models to buy what they're wearing, brands and models self-serve through an admin, and ticketing unifies across Luma / Partiful / Eventbrite into PCG's CRM.

The architecture below preserves the static, fast, SEO-friendly marketing surface and adds a thin **dynamic shell** (Astro SSR routes + a Node/edge runtime) plus a **real backend** (`pcg-cc-mcp` extensions) for streaming, commerce, tickets, and admin. The five phases are designed so each ships value on its own and the order is enforced by data dependencies — you cannot run live shopping without a product catalogue, and you cannot unify RSVPs without a ticketing integration layer.

**Week 1 directive for Akshat is in §11. Read that first.**

---

## 1. Current State (What We're Building On)

```
model-pickleball-web/
├── astro.config.mjs           Astro 5 + React 19 + Tailwind 4, static output
├── src/
│   ├── pages/                 16 routes (index, tour/[slug], for-models, etc.)
│   ├── components/            Astro components + 7 React form islands
│   ├── lib/
│   │   ├── api.ts             submitForm() → pcg-cc-mcp /api/public/model-pickleball/*
│   │   └── events.ts          HARDCODED tour stops, past events, sponsors
│   ├── layouts/BaseLayout.astro
│   └── styles/global.css      Tailwind v4
└── public/assets/             logos, sponsors, venues, photos, flyers
```

**Properties to preserve**:
- Editorial design system (`global.css`, `Section`, `BaseLayout`).
- Form submission pattern (`submitForm(key, payload, turnstileToken)`).
- Form-island architecture (React only where interactivity is needed; everything else server-rendered).
- Static deploy on Vercel.

**Gaps the plan fills**:
- No live video pipeline.
- No product catalogue, no carts, no checkout.
- No admin/back-office UI — all data is hardcoded or write-only.
- No ticketing integration — currently a single `eventbriteUrl` field on a tour stop, unused.
- No content data layer — tour stops live in TypeScript, not the database.
- **(Discovery 2026-05-25)** No backend exists for the 8 form endpoints either — see §0a. The frontend POSTs to `/api/public/model-pickleball/*` routes that do not exist on any branch of `pcg-cc-mcp`. This is a Sprint 1 prerequisite, not a Sprint 2 problem.

---

## 2. Tech Stack Recommendations

| Concern | Choice | Why |
|---|---|---|
| **Marketing site (kept)** | Astro 5 + React 19 islands + Tailwind 4 | Already in place, ships zero JS by default, ideal for SEO/landing pages. |
| **Dynamic routes (new)** | Astro SSR (`output: 'hybrid'`) on Vercel | Keeps existing static pages, adds SSR for `/live`, `/shop`, `/admin`, `/checkout`. One deploy, one repo. |
| **Backend API** | `pcg-cc-mcp` (Rust/Axum, Postgres, sqlx) — extended | Already owns Fusion client data and form ingest. Add modules for catalog, orders, tickets, streams, models, admin. |
| **Database** | ~~Postgres~~ **SQLite** (existing pcg-cc-mcp DB — superseded by §0a) | Existing pcg-cc-mcp DB is SQLite. Single source of truth across PCG properties; tenancy by `organization_id` per existing convention (see §0a — tenancy model pending Auri decision). |
| **Live ingest** | **Cloudflare Stream Live** (primary) — RTMP/SRT in, HLS out | Sub-second LL-HLS, baked-in DVR, low op-burden, simulcast to YouTube/Instagram/TikTok via Cloudflare's restream worker pattern. Alternative: Mux (better dev DX, ~2× cost). |
| **Simulcast / multi-platform** | Cloudflare Stream → YouTube Live (RTMP), Instagram Live (RTMP via Yellow Duck or Meta Live Producer), TikTok Live Studio | Cloudflare can re-egress; TikTok requires their official producer so we push a parallel RTMP from the encoder. |
| **Multicam switcher (optional)** | ATEM Mini Pro / Extreme → SRT to Cloudflare | Single-cam stops use the Ninja Pro direct to RTMP. |
| **Live shopping overlay** | React (client island) on `/live/[slug]` consuming a WebSocket channel | Operator clicks "tag SKU now" in admin → broadcast event → viewer overlay surfaces buy CTA at that timestamp. |
| **Realtime pub/sub** | Cloudflare Durable Objects or a managed Redis (Upstash) | Pick Durable Objects to stay on Cloudflare. |
| **Payments / checkout** | **Stripe** (cards + Apple/Google Pay + Link) | Native PCG account already exists; supports Connect if we ever pay brands directly. |
| **Product catalogue (Phase 2)** | Postgres tables in pcg-cc-mcp + optional Shopify Storefront mirror | Build native first. Shopify only if a brand insists on their existing storefront — then ingest via Storefront API. |
| **Ticketing integrations** | Luma API, Eventbrite API, Partiful (no public API — scrape inbound via email parsing + webhook from forwarded RSVPs) | Each event publishes to all three; webhooks/poll converge to a single `tickets` table. |
| **Admin panel** | Astro SSR + React + shadcn/ui + auth via Clerk **or** PCG's existing session cookie from `pcg-cc-mcp` | Reuse PCG auth if available — avoids a second identity system. |
| **CRM sync** | `pcg-cc-mcp` is the knowledge base — push attendees + buyers via existing pipeline | Per brief: all RSVPs/purchases unify into PCG knowledge base. |
| **Bot/spam** | Cloudflare Turnstile (already wired in `.env.example`) | Keep. |
| **Analytics** | Plausible (already configured) + Cloudflare Stream analytics + Stripe analytics | Composable; no GA. |

**Deliberate non-choices**: Next.js (Astro is already here and faster for marketing), Sanity/Contentful (we own the DB), Shopify as primary store (own the rails), Vimeo OTT (overkill).

---

## 3. System Architecture

### 3.1 Component map (high level)

```mermaid
flowchart TB
  subgraph Edge["Edge / CDN"]
    AstroSite["model-pickleball.com<br/>Astro static + SSR<br/>(Vercel)"]
  end

  subgraph LiveLayer["Live Layer"]
    Encoder["Camera Rig<br/>Ninja Pro / ATEM Mini Pro"]
    CFStream["Cloudflare Stream Live<br/>RTMP/SRT in → HLS out"]
    Restream["Simulcast Worker<br/>RTMP fan-out"]
    YT["YouTube Live"]
    IG["Instagram Live"]
    TT["TikTok Live"]
    RTPS["Realtime Pub/Sub<br/>Durable Object"]
  end

  subgraph Backend["pcg-cc-mcp (Rust/Axum)"]
    PublicAPI["/api/public/model-pickleball/*<br/>(forms, events, sponsors)"]
    AdminAPI["/api/admin/model-pickleball/*<br/>(models, brands, catalog, tickets)"]
    LiveAPI["/api/live/*<br/>(stream tokens, tag events)"]
    CommerceAPI["/api/commerce/*<br/>(cart, checkout, orders)"]
    TicketAPI["/api/tickets/*<br/>(webhooks: luma, eventbrite, partiful)"]
  end

  subgraph DB["Postgres"]
    DBCore["Core: clients,<br/>events, sponsors"]
    DBPeople["People: models, brands,<br/>contacts, tickets"]
    DBCommerce["Commerce: products,<br/>variants, orders, tags"]
    DBLive["Live: streams,<br/>tag_events"]
  end

  subgraph Ext["External Integrations"]
    Stripe["Stripe<br/>(payments, Connect)"]
    Luma["Luma API"]
    Eventbrite["Eventbrite API"]
    Partiful["Partiful<br/>(email-in)"]
  end

  Visitor["Visitor / Buyer"] -->|browses + watches| AstroSite
  Visitor -->|tap-to-buy| AstroSite
  AstroSite -->|fetch| PublicAPI
  AstroSite -->|SSR fetch| AdminAPI
  AstroSite -.->|HLS video| CFStream
  AstroSite <-.->|WebSocket| RTPS

  Encoder -->|RTMP/SRT| CFStream
  CFStream --> Restream
  Restream --> YT
  Restream --> IG
  Restream --> TT
  CFStream --> AstroSite

  Operator["Operator (Admin)"] -->|tag SKU now| AdminAPI
  AdminAPI --> RTPS

  CommerceAPI <--> Stripe
  TicketAPI <--> Luma
  TicketAPI <--> Eventbrite
  TicketAPI <-.->|inbound email parse| Partiful

  PublicAPI --- DB
  AdminAPI --- DB
  LiveAPI --- DBLive
  CommerceAPI --- DBCommerce
  TicketAPI --- DBPeople
```

### 3.2 Tap-to-buy data flow (the flagship moment)

```mermaid
sequenceDiagram
  autonumber
  participant V as Viewer (mobile)
  participant Site as model-pickleball.com /live/[slug]
  participant CF as Cloudflare Stream
  participant WS as Realtime Channel
  participant Adm as Operator Admin
  participant API as pcg-cc-mcp
  participant DB as Postgres
  participant Stripe

  V->>Site: open /live/nyc
  Site->>CF: subscribe HLS
  Site->>WS: connect channel(stream_id)
  Adm->>API: POST /api/live/{stream}/tag {model_id, product_variant_id, ts}
  API->>DB: insert tag_event (with HLS timestamp)
  API->>WS: broadcast { type:"tag", product, model, expiresAt }
  WS-->>Site: tag event
  Site->>V: render overlay "Worn by Maya · $185 · Buy"
  V->>Site: tap → /shop/checkout/[variant]?ctx=live:nyc:tag123
  Site->>API: POST /api/commerce/checkout (variant_id, ctx)
  API->>Stripe: create PaymentIntent
  Stripe-->>V: complete payment
  Stripe->>API: webhook payment_succeeded
  API->>DB: insert order, attribute to tag_event + model + stream
  API->>DB: upsert contact in PCG knowledge base
```

### 3.3 Ticketing unification

```mermaid
flowchart LR
  Luma[Luma listing] -->|webhook + polling| API
  EB[Eventbrite listing] -->|webhook + polling| API
  Part[Partiful listing] -->|forwarded RSVP emails| API
  API["pcg-cc-mcp<br/>/api/tickets/*"] --> Norm["Normalize → tickets table"]
  Norm --> KB["PCG Knowledge Base<br/>(contacts.fingerprint = lowercase email)"]
  Norm --> Dash["Admin: ticket dashboard"]
  CheckIn["Day-of check-in app<br/>(QR scan or email lookup)"] --> API
  API --> KB
```

---

## 4. Database Schema Outline

> **§0a override**: all schemas below are written in Postgres dialect for readability of design intent. They are **conceptual until translated to SQLite** before any migration ships. Translation rules:
> - `uuid PK` → `BLOB PRIMARY KEY DEFAULT (randomblob(16))`
> - `jsonb` → `TEXT` (JSON, validated in application layer)
> - `timestamptz default now()` → `TEXT NOT NULL DEFAULT (datetime('now','subsec'))`
> - `numeric` → `REAL`
> - `jsonb-GIN-indexed` → expression index on `json_extract(...)`
> - `client_id` → `organization_id` (or whatever Auri decides — see §0a #2)
>
> Migrations live in `pcg-cc-mcp/crates/db/migrations/`, e.g. `20260601000000_model_pickleball_core.sql`.

### 4.1 Core (extends existing)

```sql
-- §0a CORRECTION: of the tables this block originally claimed "already exist",
-- only `clients` (CRM-side) and `contacts` actually exist. inquiries,
-- registrations, newsletter, events, venues, sponsors — all need to be created.
-- Phase 1 makes events first-class (it's currently hardcoded in src/lib/events.ts)

events (
  id            uuid PK,
  client_id     uuid FK clients,
  slug          text UNIQUE,                -- 'new-york-2026'
  city          text,
  starts_at     timestamptz,
  ends_at       timestamptz,
  venue_id      uuid FK venues,
  status        text,                       -- draft|announced|live|completed|archived
  hero_image    text,
  created_at    timestamptz default now()
)

venues (
  id, client_id, name, city, address, lat, lng, capacity, image, blurb
)

sponsors (
  id, client_id, name, logo_url, tier,      -- venue|equipment|brand|presenting
  event_id NULLABLE                          -- NULL = season-wide
)
```

### 4.2 People (Phase 3 — admin)

```sql
models (
  id              uuid PK,
  client_id       uuid FK,
  display_name    text,
  legal_name      text,
  agency          text,
  email           text,
  phone           text,
  measurements    jsonb,                    -- {height, bust, waist, hips, shoe, ...}
  social          jsonb,                    -- {instagram: {handle, followers, updated_at}, tiktok: {...}}
  availability    jsonb,                    -- per-event opt-ins
  hero_image      text,
  status          text,                     -- prospect|booked|confirmed|declined
  created_at      timestamptz
)

brands (
  id              uuid PK,
  client_id       uuid FK,
  display_name    text,
  contact_email   text,
  tier            text,                     -- title|presenting|associate|activation
  portal_user_id  uuid FK admin_users,      -- self-serve login
  status          text,                     -- prospect|active|past
  metadata        jsonb
)

model_event_assignments (
  id, event_id, model_id, role,             -- player|host|walk-on|talent
  brand_id NULLABLE,                        -- which brand they're wearing for this show
  run_of_show_order int,                    -- predetermined sequencing
  created_at, updated_at
)

admin_users (
  id, email, role,                          -- pcg_admin|brand_portal|model_portal
  brand_id NULLABLE,
  model_id NULLABLE,
  auth_provider, auth_subject
)
```

### 4.3 Commerce (Phase 2)

```sql
products (
  id             uuid PK,
  client_id      uuid FK,
  brand_id       uuid FK brands,
  name           text,
  description    text,
  base_currency  text default 'USD',
  status         text                       -- draft|active|sold_out|archived
)

product_variants (
  id            uuid PK,
  product_id    uuid FK,
  sku           text UNIQUE,
  name          text,                       -- "Pink · M"
  price_cents   int,
  inventory     int,
  image         text,
  external_ref  jsonb                       -- shopify product/variant id if mirrored
)

product_assignments (
  id, variant_id, event_id, model_id,       -- "this is what Maya wears in NYC"
  run_of_show_order int,
  created_at
)

orders (
  id              uuid PK,
  client_id       uuid FK,
  contact_id      uuid FK contacts,
  stripe_pi_id    text,
  total_cents     int,
  currency        text,
  status          text,                     -- pending|paid|fulfilled|refunded
  attribution     jsonb,                    -- {stream_id, tag_event_id, model_id, event_id}
  shipping        jsonb,
  created_at      timestamptz
)

order_items (
  id, order_id, variant_id, quantity, unit_price_cents
)
```

### 4.4 Live + tagging (Phase 1 → 2)

```sql
streams (
  id              uuid PK,
  event_id        uuid FK events,
  cf_stream_id    text,                     -- Cloudflare Stream live input id
  playback_url    text,                     -- HLS URL
  status          text,                     -- scheduled|live|ended
  started_at      timestamptz,
  ended_at        timestamptz,
  simulcast       jsonb                     -- {youtube_url, instagram_url, tiktok_url}
)

tag_events (
  id              uuid PK,
  stream_id       uuid FK streams,
  variant_id      uuid FK product_variants,
  model_id        uuid FK models,
  hls_timestamp   numeric,                  -- seconds into the stream (for DVR replay)
  triggered_by    uuid FK admin_users,
  expires_at      timestamptz,              -- overlay auto-hides
  created_at      timestamptz default now()
)

clips (
  id              uuid PK,
  stream_id       uuid FK streams,
  start_ts        numeric,
  end_ts          numeric,
  cf_video_id     text,                     -- Cloudflare Stream VOD asset
  title           text,
  status          text                      -- pending|published
)

clip_tags (
  id, clip_id, variant_id, model_id, ts_in_clip
)
```

### 4.5 Tickets (Phase 4)

```sql
ticket_listings (
  id            uuid PK,
  event_id      uuid FK events,
  platform      text,                       -- luma|eventbrite|partiful
  external_id   text,
  url           text,
  capacity      int,
  price_cents   int,
  metadata      jsonb,
  UNIQUE (platform, external_id)
)

tickets (
  id              uuid PK,
  listing_id      uuid FK ticket_listings,
  contact_id      uuid FK contacts,         -- unified, fingerprint=lower(email)
  external_ticket_id text,
  status          text,                     -- rsvpd|paid|checked_in|no_show|refunded
  checked_in_at   timestamptz,
  checked_in_by   uuid FK admin_users,
  raw             jsonb,                    -- original payload from platform
  created_at      timestamptz
)

-- contacts already exists in pcg-cc-mcp; we extend with attribution
-- e.g. contacts.sources gains 'model_pickleball_ticket' tag
```

### 4.6 Indexes & invariants

- `tickets`: `(contact_id, listing_id)` unique to dedupe RSVPs.
- `tag_events`: index on `(stream_id, created_at)` for live overlay polling fallback.
- `orders.attribution` jsonb-GIN-indexed so we can answer "revenue attributed to Maya at NYC".
- All `client_id` foreign keys NOT NULL so multitenancy is enforced at the row level.

---

## 5. Phase 1 — Live Stream Integration

**Goal**: A viewer hits `/live/nyc` during an event and sees the live feed, embedded directly on the site, with an overlay capable of surfacing products. The same stream simulcasts to YouTube, Instagram, TikTok.

### 5.1 Components

1. **Capture**: Atomos Ninja Pro (single-cam) **or** ATEM Mini Pro (multicam) → encoder pushes RTMP/SRT.
2. **Origin**: Cloudflare Stream Live Input. One input per `streams` row. Cloudflare returns an HLS playback URL we embed.
3. **Simulcast**:
   - Primary: Cloudflare's restream worker pushes the same feed to a YouTube Live RTMP target and an Instagram Live RTMP target (via Meta Live Producer key).
   - TikTok: parallel RTMP from the encoder to TikTok Live Studio (TikTok prohibits 3rd-party restreaming).
4. **Player**: HLS.js on `/live/[slug]`, low-latency mode. Falls back to native HLS on Safari/iOS.
5. **Overlay channel**: client opens a WebSocket to a Cloudflare Durable Object keyed by `stream_id`. Operator pushes tag events; viewers receive them in <500ms.

### 5.2 New routes

```
src/pages/live/[slug].astro          SSR page — fetches stream + event from API
src/components/live/Player.tsx       React client island — HLS.js + low-latency
src/components/live/TagOverlay.tsx   React client island — WebSocket subscriber
src/pages/api/live/ws.ts             Cloudflare Worker route (or Vercel Edge)
```

### 5.3 Backend additions (pcg-cc-mcp)

- `POST /api/live/streams` — create stream (admin only); calls Cloudflare API to provision input.
- `POST /api/live/streams/:id/start` — flip status to `live`, broadcast.
- `POST /api/live/streams/:id/tag` — operator triggers an overlay; returns broadcast result.
- `GET /api/public/live/:slug` — viewer-facing: returns playback URL + current event + active tags.

### 5.4 Open questions to resolve before coding

- Does PCG already have a Cloudflare account with Stream enabled? (If not, signup is 30 min — Akshat to confirm with Auri/Owen.)
- Confirm Instagram restream legality for the specific creator account being used (Meta restricts 3rd-party RTMP to verified/professional accounts).

---

## 6. Phase 2 — Live Shopping Engine

**Goal**: A product catalogue lives in the database, brands assign pieces to models per show, the operator triggers a tag at the right moment, the viewer buys in two taps. Same engine powers tagged clips after the event.

### 6.1 Flow

1. Pre-show: brand uploads collection via portal → admin maps `product_assignments` (variant ↔ model ↔ event ↔ run-of-show order).
2. Live: operator presses the next-up button in admin → emits `tag_events` row → WebSocket broadcast → overlay appears with model, brand, price, "Buy" CTA.
3. Buyer flow: tap → `/shop/checkout?variant=&ctx=live:nyc:tag123` → Stripe Payment Element → confirmation. Attribution is recorded on the order.
4. Post-show: clips are cut (via Cloudflare Stream's clip API), `clip_tags` are inferred from the `tag_events` timeline, and the same tap-to-buy works on the recorded clip.

### 6.2 Why this is the flagship engine

Per the brief: this is the **replicable monetisation primitive for every future PCG event and industry**. The schema is intentionally industry-agnostic — the same `product_assignments` table works for a wellness brand at a Model Pickleball stop, a watch brand at a Lux Creator Studio shoot, or a sneaker drop at a future basketball pop-up. The only thing that changes per property is the front-end skin.

### 6.3 New routes

```
src/pages/shop/[product].astro       SSR product detail
src/pages/shop/checkout/[variant].astro SSR checkout
src/pages/api/commerce/checkout.ts   POST → creates PaymentIntent
src/pages/api/commerce/webhook.ts    Stripe webhook
src/pages/clips/[id].astro           Tagged clip viewer (post-event)
```

### 6.4 Non-trivial decisions

- **Inventory race**: live shopping with limited inventory means many viewers tap simultaneously. Solution: optimistic decrement in Postgres with row lock at checkout (`SELECT ... FOR UPDATE`); oversells trigger a polite "sold out — join waitlist" flow that captures the contact for the brand.
- **International**: launch USD-only; multi-currency is a Phase 5 optimization.
- **Tax**: Stripe Tax handles US sales tax automatically once the brand's nexus is configured. Brand portal collects this once.

---

## 7. Phase 3 — Admin Panel

**Goal**: PCG ops, brand teams, and model agencies can self-serve. No more hardcoded `events.ts`.

### 7.1 Surfaces

| Surface | Audience | Capabilities |
|---|---|---|
| `/admin` | PCG ops | God mode: all events, all brands, all models, all orders. Migration target for everything currently hardcoded. |
| `/admin/events/[id]` | PCG ops | Edit event details, run-of-show, stream config, simulcast keys, ticket listings. |
| `/admin/models` | PCG ops | Roster, measurements, social stats (auto-fetched weekly via social-graph crawler), booking availability. |
| `/admin/models/[id]` | PCG ops + that model | Profile self-edit, comp card, per-event assignments. |
| `/portal/brand` | Brand contact | Upload collection (CSV or one-by-one), assign pieces to models for upcoming events, view post-event sales report. |
| `/portal/agency` | Agency lead | View their models' bookings; submit team rosters per stop. |
| `/admin/sponsors` | PCG ops | Sponsor tier matrix, contracts, product-placement tracking. |
| `/admin/tickets` | PCG ops + event manager | Cross-platform RSVP/ticket list, check-in counts, conversion to PCG contacts. |
| `/admin/streams/[id]/control` | Live operator | The tag-now button (Phase 1+2 hookup). |

### 7.2 Auth

Reuse `pcg-cc-mcp`'s session cookie if it already has multi-role auth; otherwise drop in Clerk for speed. **Decision required from Auri** — see §11.

### 7.3 Migration of hardcoded data

`src/lib/events.ts` becomes a build-time fetch (or full SSR) from `GET /api/public/model-pickleball/events` and `/sponsors`. Listed already as a known gap in README §"Data dependency".

---

## 8. Phase 4 — Ticketing Integrations

**Goal**: For each stop, publish identical listings to Luma + Partiful + Eventbrite, accept RSVPs/sales on all three, unify into one ticket table + PCG knowledge base. On the day, scan QR or look up by email → check in → contact gets promoted into the PCG ecosystem.

### 8.1 Integration patterns

| Platform | Direction | Mechanism |
|---|---|---|
| **Luma** | Out + In | Luma API to create event + manage guestlist; webhook on RSVP. |
| **Eventbrite** | Out + In | Eventbrite API to publish event + listen for orders via webhook. |
| **Partiful** | In only | No public API. Use a dedicated `rsvp@model-pickleball.com` BCC + forward rule that posts inbound emails to `POST /api/tickets/partiful/email`. Parser pulls name/email/event-id from the templated Partiful email. |

### 8.2 Unification

- All three feed `tickets`. Dedupe by `(contact_id, listing_id.event_id)`.
- `contacts` is the PCG knowledge base; fingerprint = lowercase email. New emails create new contacts tagged with `source: model_pickleball_tickets`.

### 8.3 Day-of check-in

- Standalone `/admin/checkin/[event]` page on an iPad or phone.
- Two modes: QR scan (Luma/Eventbrite both issue QR; Partiful does not — use email lookup).
- Each check-in writes `tickets.checked_in_at` and triggers a contact-promotion job (adds to PCG newsletter list with consent flag honored).

---

## 9. Phase 5 — Multi-Platform Distribution

**Goal**: Maximize audience reach by syndicating both the live feed (covered in Phase 1) and the post-event clips.

### 9.1 Live (already covered)

YouTube + Instagram + TikTok simulcast. Cross-link on `/live/[slug]` so viewers know they can watch on their platform of choice.

### 9.2 Clips (post-event)

- Cloudflare Stream clip API → cut highlights from the recorded VOD.
- Auto-publish to YouTube Shorts and TikTok via their content APIs (TikTok Content Posting API requires app approval — schedule that 6+ weeks before launch).
- Each clip carries a back-link to `/clips/[id]` where the **tap-to-buy** experience continues to work — the tagged products from the live stream are pre-attached to the clip via `clip_tags` (inferred from `tag_events.hls_timestamp`).

### 9.3 SEO / discovery

- `/clips/[id]` is SSR with full OpenGraph + JSON-LD `VideoObject` schema.
- Sitemaps auto-include clip routes.

---

## 10. Phased Roadmap

Three sprints, two weeks each. Each sprint ships something demoable.

### Sprint 1 (Weeks 1–2): **Foundation + Live MVP**
- ✅ Move `events.ts` / `sponsors` from hardcode to API-backed (build-time fetch).
- ✅ Provision Cloudflare Stream account; create one test live input.
- ✅ Add `/live/[slug]` route with HLS player (no overlay yet).
- ✅ Add `streams` and `tag_events` tables + admin-only `POST /api/live/streams`.
- ✅ Add a basic operator page `/admin/streams/[id]/control` (gated, no design polish).
- ✅ End-to-end test: push RTMP from a laptop → viewer sees video on `/live/test`.
- **Demo**: a colleague watches a test stream from another network.

### Sprint 2 (Weeks 3–4): **Live Shopping + Catalogue**
- ✅ Product, variant, assignment tables + admin CRUD.
- ✅ Brand portal upload flow (`/portal/brand`).
- ✅ Tag-event broadcast: Durable Object channel + WebSocket on the player.
- ✅ Stripe Payment Element on `/shop/checkout/[variant]`.
- ✅ Order webhook → attribution → contact upsert into PCG KB.
- ✅ Run-of-show admin UI (the operator's clickable list).
- **Demo**: internal model wears a tagged piece, simulated live, two laptops can buy from the overlay.

### Sprint 3 (Weeks 5–6): **Ticketing + Distribution + Polish**
- ✅ Luma + Eventbrite webhooks, Partiful email parser → `tickets` table.
- ✅ Admin ticket dashboard + check-in page.
- ✅ Simulcast to YouTube + Instagram (TikTok parallel push).
- ✅ Clip cutting + `/clips/[id]` with retained tap-to-buy.
- ✅ Auto-publish to YouTube Shorts.
- ✅ Hardening: rate limiting, Turnstile on commerce, Stripe Tax, abandoned-cart contact capture.
- **Demo**: full dress rehearsal end-to-end with a 30-minute test event.

**Buffer week (Week 7)**: bug-bash, on-call runbook, day-of checklist for first real stop.

---

## 11. Week 1 Directive — Akshat

> **§0a override**: Monday tasks #2 and #3 (pcg-cc-mcp migration + GET endpoints) are **blocked** until Auri makes the scope + tenancy decisions added below. Monday task #4 (frontend refactor of `events.ts`) is **done** — committed on `main` of `model-pickleball-web`. Wednesday–Friday tasks remain blocked on the originally-listed 4 decisions.

You have one job this week: **stand up the data layer and prove the live pipeline works end-to-end**, even if ugly. The fancy overlay can come later.

### Mon–Tue

1. **Read this whole document.** Push back on anything unclear before you write code.
2. Pair with Auri/Owen on the **`pcg-cc-mcp` migration**: add `events`, `venues`, `sponsors` tables (Phase 1 §4.1 schema). Coordinate with the existing `feature/lux-creator-studio` branch — your migration filename should be `20260601000000_model_pickleball_core.sql`.
3. Implement `GET /api/public/model-pickleball/events` and `/sponsors` in pcg-cc-mcp.
4. In **this repo** replace `src/lib/events.ts` hardcoded export with a build-time fetch from those endpoints. Keep the same `TourStop` / `Sponsor` shapes so no UI changes.

### Wed–Thu

5. Provision a **Cloudflare Stream** account (confirm with Auri first — credentials live in 1Password under `PCG / Cloudflare`).
6. Create the `streams` and `tag_events` tables (Phase 1 §4.4 schema).
7. Add `POST /api/live/streams` (admin auth) — it should call the Cloudflare Stream API to create a live input and persist the returned ID.
8. Build a minimal `src/pages/live/[slug].astro` that fetches the stream by event slug and renders an HLS player with HLS.js. Low-latency mode enabled.

### Fri

9. **End-to-end smoke test**: push RTMP from OBS on your laptop → confirm playback on `/live/test` from another network.
10. Open a draft PR titled `feat: live stream foundation — sprint 1 day 5`. Include screenshots/screen-recording in the PR description.
11. Write a one-page lessons-learned: which Cloudflare features surprised you, where the latency lands, what we'll need to redo before sprint 2.

### Constraints (don't violate)

- **Do not** rip out the static marketing pages. They earn their keep.
- **Do not** invent a second auth system without checking with Auri — see §7.2.
- **Do not** mock pcg-cc-mcp endpoints to skip the migration. The contract is the contract.
- **Do** keep `pnpm check` green at every commit.
- **Do** open issues — not just PRs — for anything you discover that doesn't fit Sprint 1.

### Decisions needed from Auri before Friday

**Blocking Monday (new — from §0a discovery):**

0a. **Tenancy model for MP tables**: `organization_id`, `client_id`, or both? Existing pcg-cc-mcp convention is `organization_id`. The `.env.example` Fusion id points at a CRM client, not an org. Need a clear answer before any migration can be written.

0b. **Sprint 1 scope reality**: original §11 implied "3 tables + 2 GETs" was Monday. Discovery shows the entire MP backend module is missing — including the 8 form endpoints the live site already POSTs to. Which gets built first — the 8 form endpoints (so the marketing site actually works) or the events/sponsors GETs (so the dynamic shell can read from the API)? Recommend **form endpoints first** because the production site is broken without them.

**Originally listed (Wed–Fri blockers):**

1. Cloudflare Stream vs Mux (recommend Stream — confirm).
2. Reuse pcg-cc-mcp session cookie for admin auth vs add Clerk (recommend reuse — confirm scope).
3. Which IG account will be the simulcast target, and is it Meta-Verified? (Blocks Phase 3.)
4. Stripe account: use existing PCG Stripe or a Fusion-Fashion-Events-scoped Stripe Connect subaccount? (Implication: brand payouts.)

---

## 12. Risks & Open Questions

| Risk | Likelihood | Mitigation |
|---|---|---|
| Cloudflare Stream restream → IG fails (Meta verification gate) | Medium | Have Yellow Duck (desktop restreamer) as a manual fallback for the first stop. |
| TikTok Content Posting API approval delayed | Medium-High | Apply Week 1; in the meantime, schedule manual uploads from a phone — not blocking. |
| Live overlay perceived latency mismatch (HLS is ~5–10s behind reality even in LL-HLS) | High | Operator-triggered tags use HLS timestamp as anchor, not wall-clock — overlay appears at the same point relative to the video for every viewer regardless of their buffer. |
| Inventory oversell on popular drops | Medium | Row-locked checkout + waitlist contact capture (§6.4). |
| Partiful email parser breaks when they change their template | Low-Medium | Snapshot test the parser against a real email; alert on parse failure rather than silent loss. |
| Day-of network/wifi at venue is unreliable | High | Encoder uses bonded LTE (Peplink or LiveU); operator admin works offline-first for tagging, syncs on reconnect. |

---

## 13. Glossary

- **PCG**: Powerclub Global, the parent company. `pcg-cc-mcp` is its Creator Cloud backend.
- **Tour stop**: one event in the season (NYC, LA, Miami in 2026).
- **Run-of-show**: predetermined sequence of model walks / brand reveals during the live show.
- **Tag event**: an admin-triggered broadcast that surfaces a product overlay on a live stream at a specific HLS timestamp.
- **Knowledge base (KB)**: the PCG-wide `contacts` table — every form submission, ticket purchase, and live-shop buyer lands here, deduped by lowercase email.

---

## 14. Appendix — File-level diff sketch (what gets added)

```
src/pages/
├── live/[slug].astro                  + Phase 1
├── shop/[product].astro               + Phase 2
├── shop/checkout/[variant].astro      + Phase 2
├── clips/[id].astro                   + Phase 5
├── admin/index.astro                  + Phase 3
├── admin/events/[id].astro            + Phase 3
├── admin/models/[id].astro            + Phase 3
├── admin/streams/[id]/control.astro   + Phase 1/2
├── admin/tickets.astro                + Phase 4
├── admin/checkin/[event].astro        + Phase 4
├── portal/brand/index.astro           + Phase 3
└── api/
    ├── live/ws.ts                     + Phase 1 (Edge)
    ├── commerce/checkout.ts           + Phase 2
    ├── commerce/webhook.ts            + Phase 2
    └── tickets/partiful/email.ts      + Phase 4

src/components/
├── live/Player.tsx                    + Phase 1
├── live/TagOverlay.tsx                + Phase 1
├── shop/PaymentElement.tsx            + Phase 2
└── admin/RunOfShowList.tsx            + Phase 2

src/lib/
├── api.ts                             ↻ extend with admin + live + commerce keys
├── events.ts                          ↻ replace hardcode with API fetch
├── cloudflare-stream.ts               + Phase 1
├── stripe.ts                          + Phase 2
└── ticketing/
    ├── luma.ts                        + Phase 4
    ├── eventbrite.ts                  + Phase 4
    └── partiful.ts                    + Phase 4

astro.config.mjs                       ↻ output: 'hybrid' (was static)
```

---

**End of plan.** Edit-in-place against this file as decisions land. Anything tagged "decision required" in §11 should be resolved before Friday of Week 1.
