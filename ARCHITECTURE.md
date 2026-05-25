# Model Pickleball — Platform Architecture & Implementation Roadmap

**Owner**: Auri (architecture) → Akshat (implementation)
**Date**: 2026-05-25
**Status**: Draft v1 — pending stakeholder sign-off before Week 1 kickoff

---

## 1. Executive Summary

The current `model-pickleball-web` repo is a static Astro 5 marketing site backed by the `pcg-cc-mcp` service for form submissions. It does not yet support live streaming, live shopping, admin operations, ticketing integrations, or multi-platform distribution.

This document scopes five new platform pillars and lays out a 12-week implementation plan. The end-state is a **replicable live-shopping-during-broadcast engine** that PCG can re-use across Fusion Fashion Events, future verticals, and partner events. Model Pickleball is the pilot.

**Architecture principle**: keep `model-pickleball-web` as a fast static Astro site, build the live/admin surface as a sibling Next.js app (`mp-live` and `mp-admin`), and centralise all state on the existing `pcg-cc-mcp` backend. No new database — extend the existing Postgres with new schemas.

---

## 2. Current State Snapshot

| Layer | Today | Source |
|---|---|---|
| Marketing site | Astro 5, static build → Vercel | `astro.config.mjs` |
| Interactive islands | React 19 (forms, countdown) | `src/components/forms/*` |
| Backend | `pcg-cc-mcp` (Rust, external repo) | `src/lib/api.ts` |
| Form ingest | 8 endpoints at `/api/public/model-pickleball/*` | `FORM_PATHS` in `src/lib/api.ts:13` |
| Auth | None on this site; Turnstile on forms | `.env.example` |
| Tour data | Hardcoded in `src/lib/events.ts` | `TOUR_STOPS` |
| Ticketing | Eventbrite URL on each `TourStop` (unwired) | `src/lib/events.ts:11` |
| Live / video | **none** | — |
| Admin UI | **none** | — |
| Product catalogue | **none** | — |

---

## 3. Target Architecture (Master Diagram)

```mermaid
flowchart LR
  subgraph venue["On-site (per stop)"]
    cam1["Ninja Pro / ATEM Mini"]
    op["Operator console<br/>(tag-as-you-go)"]
    scanner["Check-in PWA"]
  end

  subgraph edge["Streaming Edge"]
    mux["Mux Live Stream<br/>+ Simulcast Targets"]
    relay["Restream relay<br/>(TikTok bridge)"]
  end

  subgraph distrib["Distribution"]
    yt["YouTube Live"]
    ig["Instagram Live"]
    tt["TikTok Live"]
    onsite["model-pickleball.com<br/>(Astro static)"]
    live["live.model-pickleball.com<br/>(Next.js — player + overlay)"]
  end

  subgraph backend["pcg-cc-mcp (Rust + Postgres)"]
    public["public/* routes<br/>(forms, catalogue read)"]
    admin["admin/* routes<br/>(auth-gated CRUD)"]
    webhooks["webhooks/*<br/>(Eventbrite, Luma, Mux, Shopify)"]
    db[("Postgres<br/>schemas: mp_*, fusion_*")]
  end

  subgraph commerce["Commerce"]
    shop["Shopify Headless<br/>(Storefront API)"]
    stripe["Stripe Connect<br/>(brand payouts)"]
  end

  subgraph admin_ui["mp-admin (Next.js)"]
    mod_mgmt["Model mgmt"]
    brand_portal["Brand portal"]
    ticket_dash["Ticket dashboard"]
    sponsor_mgmt["Sponsor mgmt"]
  end

  subgraph ticketing["Ticketing"]
    luma["Luma"]
    partiful["Partiful"]
    eventbrite["Eventbrite"]
  end

  cam1 -- "RTMP/SRT push" --> mux
  mux -- "RTMP out" --> yt
  mux -- "RTMP out" --> ig
  mux -- "RTMP out" --> relay
  relay -- "Bridged RTMP" --> tt
  mux -- "HLS playback" --> live
  mux -- "Webhooks" --> webhooks

  op -- "Live tag events" --> admin
  admin -- "WS push" --> live
  live -- "Product overlay" --> shop
  shop -- "Order webhooks" --> webhooks

  onsite -- "iframe embed" --> live
  onsite -- "Forms" --> public

  luma -- "Webhook" --> webhooks
  partiful -- "CSV/poll" --> webhooks
  eventbrite -- "Webhook" --> webhooks

  scanner -- "Scan in" --> admin
  admin_ui --> admin
  webhooks --> db
  public --> db
  admin --> db
  shop -.- stripe
```

---

## 4. Pillar 1 — Live Stream Integration

### 4.1 Goals
- Single embed on `model-pickleball.com` (and `live.` subdomain) that plays the active broadcast.
- Camera-agnostic: same flow works for a Ninja Pro single-cam push or an ATEM Mini multi-cam program out.
- Latency low enough for shoppable overlays to feel synchronous (target: ≤ 5s glass-to-glass).
- Simultaneous push to YouTube, Instagram, and TikTok with **no duplication of work for the operator**.
- Recordings auto-converted to VOD with the same product-tag track preserved.

### 4.2 Ingest & CDN choice — **Mux Video**

Rationale:
- Built-in **Simulcast Targets** push the same RTMP feed to YouTube and Instagram with no extra hardware.
- Native LL-HLS (Low-Latency HLS) gets us ~3–5s player latency without WebRTC complexity.
- Recording → on-demand asset is automatic; we receive a `video.asset.ready` webhook with a playback ID we can reuse for VOD.
- Mux Data ships analytics out-of-the-box (concurrent viewers, QoE).
- Per-minute pricing is predictable; no infra to operate.

Alternatives considered:
- **Cloudflare Stream**: cheaper at scale but Simulcast support is newer; less battle-tested for IG. Re-evaluate at month 6.
- **AWS IVS**: lowest latency (<3s), but no native simulcast — requires separate Restream layer for YT/IG.
- **Self-hosted SRS/MediaMTX**: highest control, lowest cost, highest ops burden. Reject for v1.

### 4.3 TikTok constraint (important)
TikTok Live does **not** accept arbitrary RTMP ingests for most accounts. Two workarounds:
1. **Restream as a bridge** for TikTok only — they have an official TikTok integration via creator OAuth. Costs ~$50/mo and adds ~1s of latency.
2. **Skip live on TikTok**, run 30–60s clipped recaps posted automatically via TikTok Content Posting API during the broadcast. Faster organic reach in practice.

**Recommendation**: ship Restream for TikTok live in v1, layer auto-clipping in v2.

### 4.4 On-site embed

`live.model-pickleball.com` is a Next.js 15 (App Router) app with two routes:
- `/` — full-bleed player + overlay (used for direct viewing and iframed onto `/tour/[slug]` during a live stop).
- `/embed` — minimal iframeable player for partners.

The Astro site embeds the player as:
```html
<iframe src="https://live.model-pickleball.com/embed?stop=miami" allow="autoplay; picture-in-picture" />
```

When no broadcast is live, the embed shows a countdown to next stop pulled from `mp_events`.

### 4.5 Data flow

```mermaid
sequenceDiagram
  participant Cam as Ninja Pro / ATEM
  participant Mux
  participant YT/IG
  participant Restream
  participant TikTok
  participant Live as live.mp.com
  participant Backend as pcg-cc-mcp
  Cam->>Mux: RTMP push (stream key)
  Mux-->>YT/IG: Simulcast RTMP
  Mux-->>Restream: Simulcast RTMP
  Restream-->>TikTok: OAuth bridge
  Mux->>Backend: webhook video.live_stream.active
  Backend->>Live: WS broadcast "live: true"
  Live->>Mux: LL-HLS playback
  Mux->>Backend: webhook video.asset.ready (VOD)
```

---

## 5. Pillar 2 — Live Shopping Engine

This is the **flagship replicable monetisation engine**. Design it to be event-agnostic from day one — Model Pickleball is the first customer, not the only customer.

### 5.1 Conceptual model

A **PieceAppearance** is the atomic unit. It binds:
- `model` (who is wearing it)
- `piece` (a SKU in the catalogue)
- `event_segment` (which run-of-show slot or live timecode range)
- `media_ref` (live stream key or VOD asset ID + start/end ms)

When a viewer taps a hotspot on the player, we look up the active `PieceAppearance` for the current playhead, surface the `piece`, and route them to Shopify checkout via the Storefront API.

### 5.2 Product catalogue — **Shopify Headless**

Rationale:
- Brands already know Shopify. Onboarding is a 10-min setup, not a contract negotiation.
- Storefront API is GraphQL, fast, well-cached.
- Multi-vendor: each brand can run their own Shopify store; we federate via the **Storefront API + a `brand_id → shop_domain` map** in our DB. Checkout stays on the brand's domain (cleanest for PCI, refunds, tax).
- Stripe Connect later if brands want unified payout (not v1).

### 5.3 Tag-as-you-go operator console

A bare-bones tablet UI used by the show producer during run-of-show:

```
┌─────────────────────────────────────┐
│  ON DECK:  Look 7 — Aria K.         │
│  ┌─────────────────────────────┐    │
│  │ 1  Selkirk Vanguard Paddle  │    │
│  │ 2  Casamigos Visor          │    │
│  │ 3  [BRAND] Court Dress      │    │
│  └─────────────────────────────┘    │
│  [ MARK LIVE NOW ] ← tap when she   │
│                     enters frame    │
│  Last marked: Look 6 — 2m 14s ago  │
└─────────────────────────────────────┘
```

Each tap writes a `piece_appearance` row with `started_at = now()` keyed against the active `live_stream_id`. The previous appearance's `ended_at` is auto-stamped. Operators don't author products; they only confirm timing.

The looks themselves (model + pieces + ordinal) are pre-loaded by brands through the admin portal before show day.

### 5.4 Viewer overlay

```
┌────────────────────────────────────┐
│                                    │
│         [ live video frame ]       │
│                                    │
│                                    │
│  ┌──────────────────────────────┐  │
│  │ Aria · LOOK 7                │  │ ← compact pill
│  │ ▸ 3 items — tap to shop      │  │
│  └──────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
       ↓ tap
┌────────────────────────────────────┐
│  Selkirk Vanguard Paddle   $149    │
│  [+ ADD]                           │
│  Casamigos Visor           $35     │
│  [+ ADD]                           │
│  Court Dress (size?)       $245    │
│  XS · S · M · L  [+ ADD]           │
│  ─────────────                     │
│  [ CHECKOUT — 3 items ]            │
└────────────────────────────────────┘
```

Cart persists across appearances via `localStorage` keyed by `cart_session_id`. Checkout hops to the brand's Shopify domain via Storefront API checkout URL with attribution params `?utm_source=mp&utm_medium=live&mp_event=miami&mp_appearance=<id>`.

### 5.5 Attribution & analytics
Every appearance, view, tap, add-to-cart, and checkout writes to `mp_shopping_event` keyed by `appearance_id`. This is the data product. It powers:
- Brand recap reports (auto-emailed 48h post-event).
- Sponsor renewal pitches.
- Model bookings (`Aria drove $X in attributable GMV across the season`).

---

## 6. Pillar 3 — Admin Panel

### 6.1 Scope
Four sub-apps under one `mp-admin` Next.js app at `admin.model-pickleball.com`:
1. **Model management** — profiles, measurements, availability calendar, social handles + scraped stats, per-show look assignments.
2. **Brand / designer portal** — collection upload (image + SKU sync from Shopify), look-builder (assign pieces to models), run-of-show pre-builder.
3. **Ticket dashboard** — unified RSVP/sales view, day-of check-in console, attendee export.
4. **Sponsor management** — tier, deliverables checklist, placement tracking (which models wore which sponsor's piece, when, with what attribution).

### 6.2 Auth & roles

| Role | Access |
|---|---|
| `pcg_admin` | Everything |
| `producer` | Run-of-show, operator console, check-in |
| `brand` | Own collection, own looks, own attribution report |
| `model` | Own profile, own availability, own booking inbox |
| `sponsor` | Own deliverables checklist, own attribution report |

Use `pcg-cc-mcp`'s existing session auth (extend it if needed — do not add a second auth system). Role checks happen server-side on every `/api/admin/*` route.

### 6.3 Why a separate Next.js app, not bolted onto Astro

| Concern | Astro static site | Next.js admin |
|---|---|---|
| Marketing perf budget | tight (sub-1s LCP) | irrelevant |
| Auth surface | none | required |
| Build time | fast | dynamic SSR/ISR |
| Deploy cadence | weekly | daily during event prep |

Coupling them slows both teams. Keep them separate; they share the same backend (`pcg-cc-mcp`) and the same component primitives (extract a tiny `@pcg/ui` package later if duplication grows).

### 6.4 Pre-built operator flow (the actual day-of UX)

```mermaid
flowchart TD
  pre[Brand uploads collection + SKUs] --> rb[Producer builds run-of-show:<br/>Look 1..N × Model × Pieces]
  rb --> doh[Day of: operator opens console]
  doh --> tap[Tap MARK LIVE per look]
  tap --> writes[(piece_appearance row)]
  writes --> overlay[Viewer overlay updates]
  writes --> recap[Post-event recap auto-generated]
```

---

## 7. Pillar 4 — Ticketing Integrations

### 7.1 Why three platforms?
Different audiences live on different platforms (Luma = tech/finance, Partiful = LA social, Eventbrite = mainstream). Selling on one cannibalises reach on the others. Solve the unification problem instead of forcing platform consolidation.

### 7.2 Ingestion strategy

| Platform | Method | Latency | Notes |
|---|---|---|---|
| **Eventbrite** | Webhooks (`order.placed`, `attendee.updated`) | seconds | Mature API; OAuth per event. |
| **Luma** | Webhooks via Luma Calendar API | seconds | Requires Plus plan. Backup: poll `/event/get-guests` every 5 min. |
| **Partiful** | No public API/webhooks | — | Hourly CSV export → manual upload UI in admin OR scraped via authenticated session (fragile, low priority). |

All inbound flows hit `POST /api/webhooks/ticketing/:platform` on `pcg-cc-mcp`, which normalises to a single `mp_attendee` row and upserts on `(event_id, email)`. Source-of-truth is **our DB**, not the platforms.

### 7.3 Day-of check-in

PWA at `checkin.model-pickleball.com` (installable, offline-capable):
- Staff scan QR (printed on tickets via our system) or search by name/email.
- Marks `checked_in_at` on `mp_attendee`.
- If unrecognised email (walk-in / forwarded ticket), add with one tap.
- Pushes new contacts straight into PCG knowledge base (`POST /api/admin/pcg/contacts`).

### 7.4 Unified QR
Issue our own QR per attendee at the moment we ingest their ticket, emailed via `Resend` from our domain. The Eventbrite/Luma QR still works at their gate if needed, but ours is the canonical scan.

---

## 8. Pillar 5 — Multi-Platform Distribution

Covered in §4.2–4.3 for live. Post-event distribution adds:

| Surface | Source | Mechanism |
|---|---|---|
| YouTube VOD | Mux asset | YouTube Data API upload from `pcg-cc-mcp` worker |
| Instagram Reels | Mux asset → ffmpeg clip per look | IG Graph API (business account) |
| TikTok | Mux asset → ffmpeg clip | TikTok Content Posting API |
| Email recap | Mux thumbnail + shopping data | Resend, day+1 |
| Brand recap PDF | Shopping data | Generated server-side (Puppeteer in worker), day+2 |

Auto-clipping uses operator's `piece_appearance` start/end timestamps as cut points. Each look becomes one shareable clip with the product link baked into the caption.

---

## 9. Database Schema Outline

New Postgres schema `mp_*` lives alongside existing `fusion_*` in the `pcg-cc-mcp` database. Use UUID v7 keys throughout for time-orderable inserts.

```sql
-- ===== EVENTS & TICKETING =====
mp_event (
  id uuid pk,
  slug text unique,           -- 'miami-2026-11-29'
  city text, venue text,
  starts_at timestamptz, ends_at timestamptz,
  status text,                -- 'draft' | 'live' | 'past'
  client_id uuid              -- fk fusion_clients (Fusion Fashion Events)
)

mp_ticket_source (
  id uuid pk, event_id fk,
  platform text,              -- 'eventbrite' | 'luma' | 'partiful'
  external_id text,
  webhook_secret text
)

mp_attendee (
  id uuid pk, event_id fk,
  email text, first text, last text, phone text,
  source_platform text, source_order_id text,
  tier text,                  -- 'general' | 'vip' | 'comp'
  qr_token text unique,
  checked_in_at timestamptz,
  pcg_contact_id uuid,        -- backref into PCG knowledge base
  raw jsonb,
  unique (event_id, email)
)

-- ===== PEOPLE =====
mp_model (
  id uuid pk,
  first text, last text, stage_name text,
  agency text, email text, phone text,
  measurements jsonb,         -- {height_cm, bust_cm, waist_cm, hip_cm, shoe_us}
  socials jsonb,              -- {ig, tiktok, agency_url}
  social_stats jsonb,         -- {ig_followers, tiktok_followers, fetched_at}
  availability jsonb,         -- ical-shaped blocks
  status text                 -- 'prospect' | 'confirmed' | 'alumni'
)

mp_brand (
  id uuid pk,
  name text, contact_email text,
  shopify_domain text,        -- 'cool-brand.myshopify.com'
  shopify_storefront_token text,
  tier text                   -- 'title' | 'presenting' | 'court' | 'gifting'
)

mp_sponsor (
  id uuid pk, brand_id fk nullable,
  name text, tier text, deliverables jsonb,
  event_id fk
)

-- ===== CATALOGUE =====
mp_collection (
  id uuid pk, brand_id fk, event_id fk,
  name text, uploaded_at timestamptz
)

mp_piece (
  id uuid pk, collection_id fk,
  name text,
  shopify_product_id text,    -- canonical SKU
  shopify_variant_id text,
  thumbnail_url text,
  price_cents int
)

-- ===== RUN OF SHOW =====
mp_look (
  id uuid pk, event_id fk,
  ordinal int,                -- 1..N
  model_id fk,
  notes text
)

mp_look_piece (
  look_id fk, piece_id fk,
  ordinal int,
  primary key (look_id, piece_id)
)

-- ===== LIVE STREAM =====
mp_live_stream (
  id uuid pk, event_id fk,
  mux_stream_id text, mux_playback_id text,
  started_at timestamptz, ended_at timestamptz,
  vod_asset_id text
)

mp_piece_appearance (
  id uuid pk,
  live_stream_id fk,
  look_id fk nullable,        -- null = unscheduled / freestyle
  piece_id fk,
  model_id fk,
  started_at timestamptz,
  ended_at timestamptz nullable,
  vod_start_ms int nullable,  -- backfilled post-stream
  vod_end_ms int nullable
)

-- ===== SHOPPING ANALYTICS =====
mp_shopping_event (
  id uuid pk,
  appearance_id fk nullable,
  session_id text,
  attendee_id fk nullable,    -- if logged in / matched
  kind text,                  -- 'view' | 'tap' | 'add_to_cart' | 'checkout_start' | 'order_placed'
  shopify_order_id text nullable,
  value_cents int nullable,
  occurred_at timestamptz,
  raw jsonb
)
```

Indexes worth calling out:
- `mp_piece_appearance (live_stream_id, started_at desc)` — overlay lookup.
- `mp_shopping_event (appearance_id, kind)` — attribution rollups.
- `mp_attendee (qr_token)` — check-in scan.

---

## 10. Tech Stack — Final Picks

| Concern | Pick | Why |
|---|---|---|
| Marketing site | **Astro 5** (existing) | No change. |
| Live player + overlay | **Next.js 15 (App Router)** | SSR for SEO, WS support, edge-cacheable. |
| Admin panel | **Next.js 15 + shadcn/ui + TanStack Table** | Standard stack; fast to build CRUD. |
| Check-in PWA | **Next.js 15 PWA** subroute of admin | Reuse auth + offline via service worker. |
| Backend | **`pcg-cc-mcp`** (Rust, existing) | Single source of truth. Add `mp_*` modules. |
| DB | **Postgres** (existing) | Add `mp_*` schema. |
| Live ingest/CDN | **Mux** | Simulcast + LL-HLS + analytics. |
| TikTok live bridge | **Restream** | Only sane TikTok path. |
| Realtime push (operator → viewers) | **Mux Data + WS via `pcg-cc-mcp`** | Already on Rust; `axum` WS is trivial. |
| Commerce | **Shopify Headless (Storefront API)** | Replicable across brands. |
| Email | **Resend** (existing PCG choice if applicable) | Confirm with PCG infra team. |
| Auth | **Existing `pcg-cc-mcp` sessions** | Don't add a new IDP. |
| Hosting | **Vercel** (marketing + live + admin) | Already in use. |
| Observability | **Mux Data** (video) + **Sentry** (apps) + **Plausible** (marketing) | Plausible already wired in `.env.example`. |

---

## 11. Phased Roadmap

A 12-week plan, three two-week sprints per phase. Dates assume kickoff Monday **2026-06-01** — adjust if Akshat's start date moves.

### Phase 1 — Foundations (Weeks 1–4, Jun 1 → Jun 26)
- W1: Repo scaffolding (`mp-live`, `mp-admin` Next.js apps), `mp_*` migration in `pcg-cc-mcp`, Mux account + test stream.
- W2: Models / brands / events CRUD in admin. Mux player embedded on `live.` reading from `mp_live_stream`.
- W3: Shopify Storefront API integration; piece catalogue sync; admin look-builder UI.
- W4: Eventbrite webhook ingest + `mp_attendee` upsert; check-in PWA MVP.

**Milestone**: A producer can model a fake event end-to-end in staging.

### Phase 2 — Live Engine (Weeks 5–8, Jun 29 → Jul 24)
- W5: Operator tag-as-you-go console; WS push from backend to player.
- W6: Viewer overlay component; cart persistence; checkout handoff to Shopify.
- W7: Mux Simulcast → YouTube + Instagram; Restream → TikTok.
- W8: Internal dry-run live stream (no audience) — full chain test.

**Milestone**: Internal team can run a 30-min mock show, tap looks, and complete a real purchase.

### Phase 3 — Polish & Pilot (Weeks 9–12, Jul 27 → Aug 21)
- W9: Luma + Partiful ingestion; unified attendee view; QR issuance via Resend.
- W10: Recap auto-clip worker (Mux asset → ffmpeg → IG/TikTok); brand recap PDF.
- W11: Sponsor management UI; attribution dashboard; role-based access cleanup.
- W12: Closed pilot live event (private guest list, ~50 attendees) → bug fixes → freeze for NY (Sept 12).

**Milestone**: Production-ready for New York stop with one week of buffer.

### Stretch (post-launch, Sept+)
- Auto-clipping post-VOD with ML look-segmentation (operator-free).
- Multi-language overlay for international IG audience.
- Affiliate codes per model (revenue share, not just bookings).

---

## 12. Week 1 Directive — Akshat

**Goal**: leave the week with the skeleton in place for everything else to slot into. No user-facing features yet — this is the foundation week.

### Monday
1. Read this doc end-to-end. File comments / questions as a GitHub issue tagged `architecture-q`.
2. Pair with Auri for 60 min to walk through `pcg-cc-mcp` repo structure — specifically the existing `public_model_pickleball.rs` route file and the `20260417000000_model_pickleball_ops.sql` migration. Get write access if you don't have it.
3. Spin up local `pcg-cc-mcp` and confirm the existing 8 form endpoints work end-to-end from this repo.

### Tuesday
1. New migration `20260601000000_mp_platform.sql` in `pcg-cc-mcp` — add the `mp_*` tables exactly as specified in §9 of this doc. Do not deviate; raise a PR comment if something looks wrong instead.
2. Create `Powerclub-Global/mp-live` (Next.js 15, App Router, TypeScript, Tailwind 4). Copy `tailwind` config and design tokens from this repo so it visually matches. Deploy a "Hello live" page to Vercel under `live.model-pickleball.com`.
3. Create `Powerclub-Global/mp-admin` (same stack + `shadcn/ui` + `next-auth` bridged to `pcg-cc-mcp` sessions). Deploy "Hello admin" behind basic-auth.

### Wednesday
1. Mux account creation (use shared `infra@powerclub.global`). Create a test Live Stream resource via API. Document the stream key handoff process (Notion page).
2. In `pcg-cc-mcp`, add `POST /api/admin/mp/live-streams` (create + return Mux stream key) and `POST /api/webhooks/mux` (handle `video.live_stream.active`, `video.live_stream.idle`, `video.asset.ready` — update `mp_live_stream` rows).
3. In `mp-live`, embed `@mux/mux-player-react` reading the active stream's playback ID from `pcg-cc-mcp`. Use a test stream pushed from OBS on your laptop to confirm the loop.

### Thursday
1. Shopify dev store setup (`mp-dev-store.myshopify.com`). Generate Storefront API token. Add three test products.
2. `GET /api/admin/mp/brands/:id/catalogue` in `pcg-cc-mcp` — proxies Storefront API GraphQL to fetch products, upserts into `mp_piece`.
3. Admin UI: minimal Brands table (list, create) + "Sync catalogue" button on each row.

### Friday
1. Eventbrite webhook subscription against a test event. Implement `POST /api/webhooks/ticketing/eventbrite` → upsert `mp_attendee`. Confirm with a test ticket purchase that the row lands.
2. Demo the full week's progress to Auri + PCG product (15 min). Bring questions and a Week 2 ticket list pre-drafted.

### Definition of Done for Week 1
- [ ] `mp_*` migration merged to `pcg-cc-mcp` `main`.
- [ ] `mp-live` and `mp-admin` deployed to staging URLs.
- [ ] A live stream pushed from OBS plays on `live.model-pickleball.com` end-to-end.
- [ ] An Eventbrite test purchase creates an `mp_attendee` row.
- [ ] Notion runbook for "how to start a stream" written.
- [ ] Week 2 ticket list drafted and reviewed.

### Working agreements
- Branch naming: `akshat/mp-<slug>`. Small PRs, daily.
- Surface ambiguity early — every "I'll figure it out as I go" decision compounds into rework. Ask in `#mp-build` Slack.
- Don't optimise prematurely. We will rewrite the operator console at least once; build the v1 fast and ugly.
- Keep `pcg-cc-mcp` changes additive — no breaking changes to existing `fusion_*` or `public/*` routes without Auri's approval.

---

## 13. Open Questions / Risks

| # | Item | Owner | Resolve by |
|---|---|---|---|
| Q1 | Does PCG have an existing identity provider we must bridge into `mp-admin`, or do we use `pcg-cc-mcp` sessions standalone? | PCG infra | Week 1 |
| Q2 | Do brands keep Shopify revenue 100% (we take a flat sponsorship fee), or do we take a % via Stripe Connect? | PCG commercial | Week 2 |
| Q3 | Partiful has no API — is the manual CSV upload acceptable for v1, or do we de-scope Partiful? | PCG product | Week 3 |
| Q4 | TikTok Live via Restream costs ~$50/mo and adds latency — confirm appetite, vs. clips-only on TikTok. | PCG product | Week 5 |
| Q5 | Who owns the Mux account billing? (Live streaming costs ~$0.005/min/viewer — a 2hr stream with 5k viewers ≈ $300.) | PCG finance | Week 1 |
| Q6 | Operator console — tablet ownership, network reliability at each venue. Do we ship hardware, or BYOD? | Production team | Week 6 |
| R1 | Multi-vendor Shopify checkout fragments the cart (each brand = separate checkout). Unified cart needs Stripe Connect or a custom checkout. Acceptable for v1? | PCG product | Week 2 |
| R2 | Instagram Live RTMP is officially deprecated for new accounts; Simulcast may break. Confirm with Mux they have a working IG path. | Akshat | Week 1 |
| R3 | TikTok Content Posting API has a 14-day approval lead time. Apply Week 1 even if we won't use it until v2. | Akshat | Week 1 |

---

## 14. Repo Layout (target end-state)

```
Powerclub-Global/
├── model-pickleball-web/      (this repo — Astro marketing site, mostly stable)
├── mp-live/                   (NEW — Next.js, player + overlay, live.model-pickleball.com)
├── mp-admin/                  (NEW — Next.js, admin + check-in PWA, admin.model-pickleball.com)
└── pcg-cc-mcp/                (existing — extended with mp_* module + webhooks)
```

This repo's only changes during the rollout:
- `src/components/LiveEmbed.astro` — iframe wrapper, added in Week 5.
- `src/pages/tour/[slug].astro` — conditionally render `<LiveEmbed>` when `mp_live_stream` is active for that stop.
- `src/lib/events.ts` — eventually replace hardcoded tour with build-time fetch from `/api/public/mp/events`.

Everything else for the platform lives in the two new repos.

---

*End of v1. Iterate against PCG sign-off; treat §11 dates as binding once kickoff confirms.*
