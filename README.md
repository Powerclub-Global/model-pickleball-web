# model-pickleball.com — Site

**Stack**: Astro 5 + React 19 islands + Tailwind 4 + TypeScript
**Target**: `www.model-pickleball.com`
**Dev port**: 4321

## Commands

```bash
pnpm install          # install deps
pnpm dev              # dev server on :4321
pnpm build            # static build → dist/
pnpm preview          # preview production build
pnpm check            # astro check + tsc --noEmit
```

## Environment

Copy `.env.example` to `.env` and fill:
- `PUBLIC_API_BASE` — pcg-cc-mcp backend base (default `http://localhost:3012` for dev)
- `PUBLIC_FUSION_CLIENT_ID` — already set to the Fusion client UUID in pcg-cc-mcp
- `TURNSTILE_SECRET` + `PUBLIC_TURNSTILE_SITE_KEY` — optional for dev; required pre-launch

## Pages (16 total)

| Route | Purpose |
|---|---|
| `/` | Hero, What-is, 3 tour cards, 5 audience CTAs, sponsors, past events |
| `/tour` | Tour overview |
| `/tour/new-york` · `/tour/los-angeles` · `/tour/miami` | Per-stop detail |
| `/about` | Produced by Fusion + timeline + team |
| `/for-models` | Model registration flow |
| `/for-agencies` | Agency team-fielding flow |
| `/for-brands` | Brand tier matrix + inquiry |
| `/for-sponsors` | Sponsorship deck request |
| `/for-media` | Press credentials |
| `/host-a-stop` | Venue pitch |
| `/past-events` | 2025 archive + gallery |
| `/press` | Press mentions + kit |
| `/contact` | General inquiry |
| `/legal` | Privacy + terms + waiver + ticketing |

## Forms (7 total)

All forms POST to pcg-cc-mcp at `/api/public/model-pickleball/*`:
- `NewsletterForm` → `/newsletter`
- `ModelRegistrationForm` → `/registrations/model`
- `AgencyForm` → `/registrations/agency`
- `BrandInquiryForm` → `/inquiries/brand` (or `/inquiries/sponsor` with `sponsor` prop)
- `MediaForm` → `/inquiries/media`
- `VenueForm` → `/inquiries/venue`
- `ContactForm` → `/contact`

Validation: zod schemas colocated with each form. React Hook Form for state. Fail-soft if backend is unreachable (surfaces `error` string).

## Assets

- `public/assets/logos/` — brand logos
- `public/assets/sponsors/` — sponsor marks
- `public/assets/venues/` — venue photos
- `public/assets/events/` — flyers
- `public/assets/photos/` — event recap photos

Source-of-truth originals are at `/topos/fusion-fashion-events/landing-pages/model-pickleball/assets/` — `public/assets/` is a copy.

## Deployment

Target: Vercel (Astro adapter auto-detected). DNS cutover plan + Wix redirects are in the parent `PLAN.md` §14.

## Data dependency

The site depends on these pcg-cc-mcp endpoints (backend built in parallel — see the `feature/lux-creator-studio` branch for migration `20260417000000_model_pickleball_ops.sql` and the `public_model_pickleball.rs` route file):

- `POST` — 8 form endpoints
- `GET /api/public/model-pickleball/events` — tour data (not yet wired; tour is currently hardcoded in `src/lib/events.ts`)
- `GET /api/public/model-pickleball/sponsors` — sponsor wall (hardcoded too)

When the backend ships GETs, we can fetch these at build time instead of keeping them hardcoded.
