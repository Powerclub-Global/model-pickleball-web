# Provisioning runbook — first-time setup before Phase B

Phase A is committed. Before Phase B (the public `/live` page) lands, we
need a real Neon DB and a Cloudflare Stream Live Input wired up. ~15 min
of clicking, plus migrate + seed.

## 1. Link the repo to a Vercel project (~3 min)

```bash
cd ~/topos/fusion-fashion-events/landing-pages/model-pickleball/site
npx vercel@latest link
```

When prompted:
- Scope: pick the same scope FFE uses (`kingbodhis-projects` per the FFE
  handoff)
- Link to existing? **No** — create new
- Project name: `model-pickleball-web`
- Directory: `.` (current)
- Modify settings? **No** (Astro is auto-detected)

Then create the first deployment so the project actually exists in Vercel:

```bash
npx vercel@latest --yes
```

That'll deploy whatever's on this branch as a preview. Url will be
something like `https://model-pickleball-web-xxxxxx.vercel.app`.

## 2. Add Neon Postgres via Vercel Marketplace (~5 min)

In the Vercel dashboard:
1. Open the `model-pickleball-web` project
2. **Storage** tab → **Create Database** → **Marketplace** → **Neon**
3. Plan: Free is fine for now
4. Name: `mp-live`
5. Region: pick close to your viewers (default works)
6. **Connect** to the project. Apply to **Production + Preview + Development**.

Vercel auto-injects these env vars into the project:
- `DATABASE_URL` (pooled, what Prisma uses at runtime)
- `DATABASE_URL_UNPOOLED` (what `prisma migrate` uses)

Pull them locally:

```bash
npx vercel@latest env pull .env.local
```

## 3. Create the Cloudflare Stream Live Input (~1 min)

Same Cloudflare account FFE uses. The `CF_API_TOKEN` lives in
`~/.cf_stream.env` from the FFE setup.

```bash
CF_INPUT_NAME="Model Pickleball — Sip & Pickle Wynwood 2026-05-24" \
  node scripts/provision-cf-live-input.mjs
```

Copy the `CF_STREAM_LIVE_INPUT_ID=...` line into `.env.local`. The
customer subdomain is the same as FFE's:

```
PUBLIC_CF_STREAM_CUSTOMER_SUBDOMAIN=customer-pgpql92xumpqnyup.cloudflarestream.com
```

You'll also want these in Vercel for production deploys:

```bash
npx vercel@latest env add CF_API_TOKEN          # paste from ~/.cf_stream.env
npx vercel@latest env add CF_ACCOUNT_ID         # paste from ~/.cf_stream.env
npx vercel@latest env add CF_STREAM_LIVE_INPUT_ID
npx vercel@latest env add PUBLIC_CF_STREAM_CUSTOMER_SUBDOMAIN
```

## 4. Generate a JWT secret (~10 sec)

```bash
echo "JWT_SECRET=$(node -e 'console.log(require(\"crypto\").randomBytes(48).toString(\"hex\"))')" \
  >> .env.local
```

Add it to Vercel too:

```bash
npx vercel@latest env add JWT_SECRET   # paste the same value
```

## 5. Apply the schema (~30 sec)

With `.env.local` populated, create the initial migration and apply it:

```bash
pnpm db:migrate -- --name init
```

Prisma creates `prisma/migrations/<timestamp>_init/migration.sql` and
applies it to the Neon DB. Commit the migration file afterwards.

## 6. Seed the OWNER admin (~20 sec)

Add bootstrap creds to `.env.local`:

```
ADMIN_BOOTSTRAP_EMAIL=bodhimgmt@gmail.com
ADMIN_BOOTSTRAP_PASSWORD=changeMeImmediately
ADMIN_BOOTSTRAP_NAME="Aaren Sirak"
```

Then:

```bash
pnpm db:seed
```

Output should be `Created OWNER admin user: bodhimgmt@gmail.com`.

**Rotate that password as soon as the admin password-change flow is
built in Phase C.** The bootstrap creds are dev-only and should never be
committed.

## 7. Verify everything resolves

```bash
pnpm exec tsc --noEmit          # type-check, expect zero errors
pnpm db:studio                  # opens Prisma Studio in browser → confirm AdminUser row
```

You're now ready for Phase B (`/live` page).
