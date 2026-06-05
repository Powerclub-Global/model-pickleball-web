# Open Questions for Auri — 2026-05-28

**From**: Akshat (akshttdev)
**Context**: After Wed pivot moving backend out of `pcg-cc-mcp` into this repo (Astro endpoints + Turso). Consolidated here for one round-trip review. Several of the original Q's are obviated by the pivot — flagged below.

---

## Status update — what changed since the last list

| Original Q | New status |
|---|---|
| ~~Q1 — Contacts KB upsert target~~ | **Obviated** — we own our DB now; no PCG-wide contacts table to upsert into |
| ~~Q2 — Newsletter unique key shape~~ | **Obviated** — we own the schema. Settled as `(email, source)` unique |
| ~~Q4 — `MODEL_PICKLEBALL_ORGANIZATION_ID` UUID~~ | **Obviated** — not multi-tenant inside another org anymore |
| ~~Q9 — `pcg-cc-mcp/main` CI~~ | **Out of scope** — we left that repo |
| **Q3, Q5, Q6, Q7, Q8** | Still pending — details below |

---

## Q3 — Defer Turnstile server-side verification?

The 8 form POST endpoints in PR #6 capture the Turnstile token in a `turnstile_token` column but do **not** call Cloudflare's siteverify endpoint to validate it server-side. Two options:

1. **Defer to a follow-up PR** (recommended). Forms 404 in prod today — getting them live and accepting submissions is higher priority than bot-proofing them. Site key on the client gives us most of the protection in practice; siteverify is the belt-and-suspenders layer.
2. **Wire it now** — needs `TURNSTILE_SECRET` env var + ~30 lines of verify-call code in `src/lib/api/handler.ts`.

**Recommendation**: defer.

**Affects**: nothing structural — column already exists, follow-up PR is small.

---

## Q5 — Cloudflare Stream vs Mux

**Recommendation: Cloudflare Stream.** Findings from the 2026-05-26 doc read (full table in `docs/superpowers/specs/2026-05-27-backend-pivot-astro-turso-design.md`):

- LL-HLS is now default GA on CF, **<3s glass-to-glass** — meets the original `ARCHITECTURE.md §4.2` ≤5s target with margin
- Pricing: $5/1000min recorded + $1/1000min delivered. **No per-viewer multiplier** (Mux charges per viewer-minute) — materially cheaper at scale
- Neither CF nor Mux natively simulcasts to **IG or TikTok** — both need a Restream-style bridge regardless. That neutralises Mux's IG-reliability rationale from the original architecture
- CF lacks Mux Data's QoE analytics — acceptable tradeoff for v1; revisit at month 6

Confirm CF Stream and I'll provision the account + wire `mp_streams.provider='cloudflare'` flows in the next PR.

**Affects**: `POST /api/admin/streams` implementation, RTMP smoke test, what API token gets stored in 1Password.

---

## Q6 — Admin auth

The `/live/[slug].astro` page reads from `mp_streams` but nothing yet writes to it. The admin route that creates streams (`POST /api/admin/streams`) needs auth — anyone calling it can mint stream keys. Two options:

1. **Reuse `pcg-cc-mcp` session cookie** — cheapest, fastest, matches existing pattern. But: we just moved the backend out of pcg-cc-mcp, so this cookie now has to cross domains, which is awkward.
2. **Add Clerk** — extra dep + cost (~$25/mo for our scale), but better DX for non-engineers and role mgmt out of the box. Self-contained.
3. **Simple env-var-checked basic auth** for v1 — single shared admin token, no IDP. Ship this week. Replace later.

**Recommendation**: option **3** for v1, revisit when we have multiple admin users.

**Affects**: nothing in PR #6 — the admin route isn't built yet.

---

## Q7 — IG simulcast account

For Cloudflare Stream / Mux to push live to Instagram, we need:

- Which IG account does the simulcast go to? (`@modelpickleball`? a personal account?)
- Is it **Meta-Verified**? IG Live RTMP ingest is officially restricted to verified business accounts — without verification the simulcast just won't connect

If the account isn't Meta-Verified, we should drop IG Live entirely from v1 and ship recap clips post-event via the IG Graph API instead. (Same outcome IG views are mostly chasing.)

**Affects**: whether IG Live appears in the simulcast targets list for the first stop.

---

## Q8 — Stripe

For the live-shopping flow (per `ARCHITECTURE.md §5.2`), brands check out on their own Shopify domains. The question is how PCG takes its cut:

1. Brands keep 100% on their Shopify; we earn via separate sponsorship fees (no Stripe Connect)
2. We take a % via Stripe Connect — either the **existing PCG Stripe account** or a new **Fusion-Fashion-Events Connect subaccount**

Option 1 is the simplest v1 — no Stripe onboarding required from brands. Option 2 unlocks per-transaction revenue but adds an onboarding step that will slow brand signup.

**Recommendation**: option **1** for v1. Add Connect if we hit volume that makes the sponsorship-fee model leaky.

**Affects**: nothing in this PR. Becomes relevant when we ship the operator console + viewer overlay (Phase 2 W5–8).

---

## TL;DR — what unblocks what

| If you answer… | …it unblocks |
|---|---|
| Q5 (CF vs Mux) | Provisioning the streaming account + the `mp_streams` provider integration |
| Q6 (admin auth) | `POST /api/admin/streams` handler |
| Q7 (IG account) | Simulcast targets configuration |
| Q3 (Turnstile) | Bot-proofing follow-up PR |
| Q8 (Stripe) | Phase 2 commerce work (not v1-blocking) |

If you can only answer one: **Q5**. It blocks the most downstream work.
