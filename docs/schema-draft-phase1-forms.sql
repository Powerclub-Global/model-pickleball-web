-- =============================================================================
-- DRAFT — Forms-first phase 1 migration for pcg-cc-mcp.
--
-- Target file once approved:
--   crates/db/migrations/20260526000000_model_pickleball_forms.sql
--
-- After committing the migration in pcg-cc-mcp, run:
--   flox activate -- cargo sqlx prepare --workspace
-- and commit the resulting .sqlx/ changes.
--
-- Conventions: matches actual recent practice in pcg-cc-mcp
-- (e.g. 20260426000000_video_studio.sql), which still uses BLOB ids and
-- BLOB FKs to organizations(id). The .claude/rules/database.md file says
-- "new columns TEXT" but the codebase hasn't migrated yet — using BLOB so
-- the FK to organizations(id BLOB) actually works without bind_uuid_blob
-- friction across the model layer.
--
-- ARCHITECTURE.md §4 names `inquiries`, `registrations`, `newsletter` but
-- gives no column-level schema. The 4-table grouping below is inferred from
-- the 8 form payloads in model-pickleball-web/src/components/forms/*.tsx
-- and the 8-key map in model-pickleball-web/src/lib/api.ts.
--
-- Deferred to a follow-up PR (out of scope for this migration):
--   - Upsert into the central PCG contacts knowledge base on every form
--     submit (per ARCHITECTURE.md §13). The MP contacts table appears to
--     be project_id-scoped (crm_contacts), so the upsert target needs to
--     be confirmed with Auri before wiring.
--   - Turnstile token verification in handlers (log-only for v1).
--   - events / venues / sponsors (separate migration once forms ship).
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- newsletter_subscribers — POST /api/public/model-pickleball/newsletter
-- Payload: { email }
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id              BLOB PRIMARY KEY DEFAULT (randomblob(16)),
    organization_id BLOB NOT NULL REFERENCES organizations(id),
    email           TEXT NOT NULL,
    source          TEXT NOT NULL DEFAULT 'model_pickleball',
    created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
    deleted_at      TEXT,
    UNIQUE (organization_id, email)
);
CREATE INDEX IF NOT EXISTS idx_newsletter_org   ON newsletter_subscribers(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_newsletter_email ON newsletter_subscribers(email)           WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- mp_contact_submissions — POST /api/public/model-pickleball/contact
-- Payload: { first, last, company?, email, phone, instagram?, website?, inquiry }
-- Typed columns since the schema is small and queryable.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mp_contact_submissions (
    id              BLOB PRIMARY KEY DEFAULT (randomblob(16)),
    organization_id BLOB NOT NULL REFERENCES organizations(id),
    first_name      TEXT NOT NULL,
    last_name       TEXT NOT NULL,
    company         TEXT,
    email           TEXT NOT NULL,
    phone           TEXT NOT NULL,
    instagram       TEXT,
    website         TEXT,
    inquiry         TEXT NOT NULL,
    -- Workflow
    status          TEXT NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new','contacted','qualified','closed','spam')),
    handled_by      BLOB REFERENCES users(id),
    handled_at      TEXT,
    -- Audit
    cf_turnstile_token TEXT,
    ip_address      TEXT,
    user_agent      TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
    deleted_at      TEXT
);
CREATE INDEX IF NOT EXISTS idx_mp_contacts_org    ON mp_contact_submissions(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mp_contacts_email  ON mp_contact_submissions(email)           WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mp_contacts_status ON mp_contact_submissions(status)          WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- mp_registrations — model + agency signups
--   POST /api/public/model-pickleball/registrations/model
--   POST /api/public/model-pickleball/registrations/agency
-- Common typed columns + JSON payload for kind-specific fields.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mp_registrations (
    id              BLOB PRIMARY KEY DEFAULT (randomblob(16)),
    organization_id BLOB NOT NULL REFERENCES organizations(id),
    kind            TEXT NOT NULL CHECK (kind IN ('model','agency')),
    -- Common queryable fields (present in both kinds)
    email           TEXT NOT NULL,
    phone           TEXT NOT NULL,
    -- Kind-specific fields stored as JSON (validated at app layer via zod-mirroring rust structs)
    -- model:  first_name, last_name, instagram, agency?, city_preference, experience, waiver_accepted, photo_release?
    -- agency: agency_name, contact_first, contact_last, title?, instagram?, models_interested, cities[], notes?
    payload         TEXT NOT NULL,
    -- Workflow
    status          TEXT NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new','contacted','approved','rejected','spam')),
    handled_by      BLOB REFERENCES users(id),
    handled_at      TEXT,
    -- Audit
    cf_turnstile_token TEXT,
    ip_address      TEXT,
    user_agent      TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
    deleted_at      TEXT
);
CREATE INDEX IF NOT EXISTS idx_mp_regs_org        ON mp_registrations(organization_id, kind, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mp_regs_email      ON mp_registrations(email)                         WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mp_regs_created    ON mp_registrations(created_at)                    WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- mp_inquiries — brand / sponsor / media / venue business-dev inquiries
--   POST /api/public/model-pickleball/inquiries/brand
--   POST /api/public/model-pickleball/inquiries/sponsor
--   POST /api/public/model-pickleball/inquiries/media
--   POST /api/public/model-pickleball/inquiries/venue
-- Same pattern as mp_registrations.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mp_inquiries (
    id              BLOB PRIMARY KEY DEFAULT (randomblob(16)),
    organization_id BLOB NOT NULL REFERENCES organizations(id),
    kind            TEXT NOT NULL CHECK (kind IN ('brand','sponsor','media','venue')),
    -- Common queryable fields (present across all 4 kinds — derived from form payloads)
    email           TEXT NOT NULL,
    phone           TEXT,
    -- Full kind-specific payload as JSON
    payload         TEXT NOT NULL,
    -- Workflow
    status          TEXT NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new','contacted','qualified','won','lost','spam')),
    handled_by      BLOB REFERENCES users(id),
    handled_at      TEXT,
    -- Audit
    cf_turnstile_token TEXT,
    ip_address      TEXT,
    user_agent      TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
    deleted_at      TEXT
);
CREATE INDEX IF NOT EXISTS idx_mp_inq_org      ON mp_inquiries(organization_id, kind, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mp_inq_email    ON mp_inquiries(email)                         WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mp_inq_created  ON mp_inquiries(created_at)                    WHERE deleted_at IS NULL;

-- =============================================================================
-- Open questions for Auri (call out in PR description)
-- =============================================================================
-- 1. Tenancy: assumed organization_id (matches video_studio.sql et al.).
--    Confirm. If MP needs project-scoping like crm_contacts, rename.
--
-- 2. Contacts KB upsert: per ARCHITECTURE.md §13 every submission should
--    also land in the PCG knowledge base. Target table looks like crm_contacts,
--    which is project_id-scoped. What's the canonical "PCG-wide contacts"
--    table, or do we upsert into a specific MP project_id?
--
-- 3. Should newsletter unique key include source, or is (org,email) enough?
--    (Drafted (org,email).)
--
-- 4. Spam mitigation: drafted columns for Turnstile token + IP + UA so
--    handlers can record what arrived. Verification (calling Cloudflare)
--    is a follow-up PR — agreed?
