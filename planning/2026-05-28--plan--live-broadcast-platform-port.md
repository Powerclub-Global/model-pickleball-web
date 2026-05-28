# Live Broadcast Platform — Port to Model Pickleball

**Date**: 2026-05-28
**Branch**: `feat/live-broadcast-platform`
**Worktree**: `/Users/sirakstudios/topos/fusion-fashion-events/landing-pages/model-pickleball/site`
**Base**: `main` (commit `2f67777` — initial Astro site)
**Source**: FFE Phase 1.5 codebase at `~/topos/fusion-fashion-events/website-app/`
**Reference**: `/Users/sirakstudios/topos/fusion-fashion-events/LIVE-BROADCAST-PRD.md`

## Why

FFE shipped Phase 1.5 yesterday — Neon + Prisma + admin CRUD + live pinning
cockpit + SSE-driven shopping rail on `/live`. The same platform now ports
to Model Pickleball so each event franchise has its own independent live
broadcast surface (own DB, own Cloudflare Stream input, own Stripe future).
Per Aaren's direction: client repos are independent; we share *code patterns*
not infrastructure.

## End state

- Model Pickleball's existing Astro site picks up:
  - `/live` — public broadcast page (Cloudflare Stream player + SSE-subscribed shopping rail + lineup widget + replays grid)
  - `/admin/*` — admin cockpit (brands + products + shows + live pinning control)
- Backend: Astro server endpoints in `src/pages/api/` matching FFE's API shape
- Data: Prisma + new Neon DB, identical schema to FFE
- Streaming: new dedicated Cloudflare Stream Live Input for MP events

## Approach: all-Astro

One repo, one stack. Public `/live` is an Astro page mounting React islands.
Admin pages are Astro server-rendered with React islands for the cockpit
interactions. FFE's React components lift over as-is; only the backend
(Next.js Server Actions / Route Handlers) is re-implemented as Astro
endpoints.

Trade-offs:
- ✅ Single deploy, single stack, no admin-on-different-domain complexity
- ✅ Marketing pages stay light (Astro zero-JS default)
- ⚠️ More boilerplate for form posts vs Next 16 Server Actions
- ⚠️ FFE's `proxy.ts` (Next 16 middleware) becomes Astro middleware in `src/middleware.ts`

## Phases

### Phase A — Infrastructure (today, ~2-3h)
- [ ] Add deps: `@prisma/client`, `prisma`, `bcryptjs`, `jose`, `@types/bcryptjs`
- [ ] Copy `prisma/schema.prisma` from FFE (unchanged — same schema)
- [ ] Add `lib/prisma.ts` singleton
- [ ] Add `lib/cloudflare-stream.ts` API client (lift from FFE)
- [ ] Add `lib/auth.ts` (bcrypt) + `lib/session.ts` (jose JWT)
- [ ] Add `.env.example` documenting required env vars
- [ ] Add `prisma/seed.ts` for OWNER admin seeding
- [ ] User provisions Neon DB (Vercel Marketplace) + provides DATABASE_URL
- [ ] User provisions Cloudflare Stream Live Input + provides UID
- [ ] Run `prisma migrate dev` to bring DB up
- [ ] Run seed to create OWNER admin

### Phase B — Public /live page (~1 day)
- [ ] `src/pages/live.astro` Astro page with `client:load` React island
- [ ] Copy React components from FFE:
  - `components/live/StreamPlayer.tsx`
  - `components/live/LiveDashboard.tsx` (SSE subscriber)
  - `components/live/ShoppingRail.tsx`
  - `components/live/LineupWidget.tsx`
  - `components/live/OffAirHero.tsx`
  - `components/live/Countdown.tsx`
  - `components/live/ReplaysGrid.tsx`
  - `components/live/BrandCTARail.tsx`
  - `components/live/SimulcastRail.tsx`
- [ ] Adapt theming to Model Pickleball (purple/coral runway palette vs FFE's gold)
- [ ] `src/pages/api/live/state.ts` — initial state endpoint
- [ ] `src/pages/api/live/stream.ts` — SSE endpoint emitting state-version diffs
- [ ] `src/pages/api/live/replays.ts` — Cloudflare Stream VOD list

### Phase C — Admin cockpit (~1-2 days)
- [ ] `src/middleware.ts` Astro middleware protecting `/admin/*` (Astro middleware was added in 4.0; we're on 5.x)
- [ ] `src/pages/admin/login.astro` + form
- [ ] `src/pages/admin/index.astro` dashboard
- [ ] `src/pages/admin/brands/*` CRUD pages + form island
- [ ] `src/pages/admin/products/*` CRUD pages + form island
- [ ] `src/pages/admin/shows/*` CRUD + `[id]/control` cockpit
- [ ] `src/pages/api/admin/*` endpoints (replace FFE's Next Server Actions)
- [ ] Bring over admin form components from FFE (mostly unchanged)

### Phase D — Mock data + test run (~half day)
- [ ] Seed Quiala Collection brand (logo, bio, instagram)
- [ ] Seed 8-10 products from MVI_1908 looks (extracted from the v5 reel work)
- [ ] Create Show "Sip & Pickle Wynwood — Volition Showcase" (`live_input_id` set to MP's new CF Stream input UID)
- [ ] Create ShowSegments (one per major model walk, with timecodes)
- [ ] Pre-pin products to segments
- [ ] OBS profile: Media Source loads `MVI_1908_corrected.MP4` → push to MP's CF Stream Live Input
- [ ] Open `/live` in browser, open `/admin/shows/[id]/control` on phone
- [ ] Push play in OBS → producer pins products from cockpit as walks happen → public viewer sees the rail populate
- [ ] Verify SSE updates within ~2s

## Things specific to MP (vs FFE)

- **Brand**: Model Pickleball — different colors, fonts, vibe. Coral/purple energy vs FFE's gold/navy.
- **Stack metadata**: Astro 5 + React 19 + Tailwind 4. FFE is Next.js 16 + Tailwind 4.
- **DB**: separate Neon project (`mp-live` or similar). No cross-DB joins with FFE.
- **CF Stream Live Input**: separate input UID. Recordings group cleanly per event series.
- **Vercel project**: deploys from `Powerclub-Global/model-pickleball-web` (the existing repo). Add `live.model-pickleball.com` later if we want a subdomain; for now `/live` on the main domain.

## Out of scope (Phase 2+)

- Simulcast to YouTube/IG/FB/TikTok (FFE deferred this too)
- Per-brand storefronts (Phase 2)
- Native cart + Stripe Checkout (Phase 3 — same plan as FFE)
- Migration from any existing Shopify (MP has none yet; greenfield)

## Risks

- **Astro middleware + Next.js proxy patterns differ.** Astro's `src/middleware.ts` is fine but FFE relies on Next 16's path-based `proxy.ts`. Re-implement, don't transliterate.
- **No Server Actions in Astro.** All FFE form submissions go through Server Actions; we re-route them as `POST` to `/api/admin/*` endpoints with `multipart/form-data`. React forms use `fetch()` instead of the `<form action={serverAction}>` pattern.
- **Prisma + serverless Astro on Vercel.** Need to use the Neon serverless driver (`@neondatabase/serverless`) with Prisma's data proxy mode to avoid connection storms in serverless functions. FFE uses standard Prisma with `directUrl`; we'll do the same.
- **Test run depends on OBS + Cloudflare Stream live input being warmed up.** First connection from new account often takes 30-60s to start delivering — plan a dry-run before the real test.

## Done when

- [ ] User can log in at `/admin`
- [ ] User can create brand + products + show + segments via UI
- [ ] User starts OBS → `/live` flips to LIVE NOW within ~10s
- [ ] User pins a product → shopping rail on `/live` shows it within ~2s
- [ ] After ending the show, the VOD appears in the replays grid with timecode-pinned products preserved
- [ ] Mock test passes end-to-end with MVI_1908 as the source feed
