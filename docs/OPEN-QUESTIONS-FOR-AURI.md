# Open Questions for Auri — 2026-05-26

**From**: Akshat (akshttdev)
**Context**: Sprint 1 Day 2. Three draft PRs are sitting on local-green validation; Wed–Fri live-stream work needs unblocks too. Consolidated here for one round-trip review.

---

## Blocking PR #76 / #77 merge (need by EOD Tue if we want Wed merge)

### Q1 — Contacts KB upsert target
Where do form-submitter emails (newsletter signup, contact form, registrations, inquiries) land in the PCG knowledge base? Two options I can see:

1. There's a canonical PCG-wide contacts table I haven't found yet — point me to it and I'll wire upserts to that.
2. There isn't one yet — we create a Fusion `project_id` constant and upsert into `crm_contacts` with that scope.

`crm_contacts` is `project_id`-scoped in current schema; without an answer here, form submissions just hit the MP-specific tables and never reach the CRM side.

**Affects**: PR #76 follow-up commit (small — one upsert helper invoked from 8 handlers).

### Q2 — Newsletter unique key
Current migration uses `UNIQUE (organization_id, email)`. Is that the right key, or should we also include `source` (e.g. `'tour'` vs `'partners'` vs `'media'`) so the same email can subscribe from multiple surfaces?

**Affects**: PR #76 migration (column already there; just an index change).

### Q3 — Defer Turnstile verification?
Columns to capture the Turnstile token are already in the migration. Two options:

1. Defer server-side verification to a follow-up PR (we ship without it, accept some bot risk).
2. Wire it in this PR — needs `TURNSTILE_SECRET_KEY` env var and ~30 lines of verify-call code.

**Recommendation**: defer. Forms 404 in prod today; getting them working is higher urgency than bot-proofing them.

**Affects**: PR #76 (skip-and-comment vs +1 commit).

### Q4 — `MODEL_PICKLEBALL_ORGANIZATION_ID`
Which `organizations.id` UUID should the backend use for Model Pickleball form submissions? Without this env var, every form endpoint returns 400 once merged.

**Action needed**: send the UUID (or tell me to create the org row with name "Model Pickleball" if it doesn't exist).

---

## Blocking Wed–Fri (live stream foundations — `ARCHITECTURE.md §11` Phase 1 W2)

### Q5 — Cloudflare Stream vs Mux
**Recommendation: Cloudflare Stream.** Findings from today's doc read (full table in `docs/STATUS-2026-05-26.md`):

- LL-HLS is now default GA on CF, <3s glass-to-glass — meets the §4.2 ≤5s target with margin
- Pricing $5/1000min recorded + $1/1000min delivered (no per-viewer multiplier — meaningfully cheaper than Mux at scale)
- Neither CF nor Mux natively simulcasts to IG or TikTok — both need a Restream bridge regardless, so Mux's IG-reliability rationale from Architecture v1 is moot
- CF lacks Mux Data's QoE analytics (acceptable tradeoff for v1)

Confirm Cloudflare Stream and I'll provision the account Wed morning.

### Q6 — Admin auth
For `mp-admin` (per `ARCHITECTURE.md §6.2`):

1. Reuse pcg-cc-mcp's existing session cookie (cheapest, fastest, matches current pattern).
2. Add Clerk (extra dep + cost, but better UX for non-engineers + role mgmt out of the box).

**Recommendation**: reuse pcg-cc-mcp sessions for v1. Revisit if non-eng users join admin.

### Q7 — IG simulcast
Which Instagram account does the live simulcast go to? Is it **Meta-Verified**? (Affects whether IG Live RTMP ingest will work — IG Live RTMP is officially deprecated for non-business / non-Meta-Verified accounts.)

### Q8 — Stripe
For brand checkout via Shopify (Architecture §5.2):

1. Brands keep 100% on their own Shopify, we earn via separate sponsorship fees (no Stripe Connect needed).
2. We take a % via Stripe Connect — either existing PCG account or a new Fusion-Fashion-Events Connect subaccount.

**Affects**: whether v1 needs Stripe Connect onboarding flow in `mp-admin` or not.

---

## Operational (not a decision — flag for visibility)

### Q9 — `pcg-cc-mcp/main` CI is red
Two pre-existing compile errors on every PR. **Not MP scope** — but our PRs inherit them by branching off main.

- `E0050` / `E0061`: `PlatformConnector::exchange_code` arity mismatch in `crates/services/src/services/social/connectors/retry_wrapper.rs:87`
- `E0063`: missing fields `height` and `width` in `video_job::CreateVideoJob`
- Plus ~500 rustfmt diffs (toolchain mismatch on prior commits)

Who owns fixing this? Happy to take a swing if you point me at the intended `exchange_code` signature.

---

## TL;DR for nudging

Today is unblocked work day done. Tomorrow's unblocked work needs Q5–Q8 by EOD Wed at latest. Q1–Q4 should land asap to merge the form PRs.

If I had to prioritise: **Q4 first** (one-line UUID answer, unblocks form endpoints from 400-ing), then **Q5** (vendor decision, unblocks the whole live-stream sprint).
