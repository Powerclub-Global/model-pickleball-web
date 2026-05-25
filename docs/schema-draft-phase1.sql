-- =============================================================================
-- DRAFT — not yet approved. Awaiting Auri's call on tenancy column choice.
--
-- Target file in pcg-cc-mcp once approved:
--   crates/db/migrations/20260526000000_model_pickleball_core.sql
--
-- After committing the migration in pcg-cc-mcp, run:
--   flox activate -- cargo sqlx prepare --workspace
-- and commit the resulting .sqlx/ changes.
--
-- Conventions followed (from pcg-cc-mcp/.claude/rules/database.md):
--   - UUIDs as TEXT (not BLOB — that's legacy-only)
--   - Timestamps as TEXT with datetime('now','subsec') default
--   - CHECK constraints for enum-like status/tier columns
--   - Explicit index on every FK column and frequently-queried field
--   - Soft delete via nullable deleted_at on every deletable row
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- venues — physical locations that host tour stops
-- -----------------------------------------------------------------------------
CREATE TABLE venues (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  city            TEXT NOT NULL,
  address         TEXT,
  lat             REAL,
  lng             REAL,
  capacity        INTEGER,
  image           TEXT,
  blurb           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
  deleted_at      TEXT
);
CREATE INDEX idx_venues_org  ON venues(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_venues_city ON venues(city)            WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- events — one row per tour stop (NYC, LA, Miami, ...)
-- -----------------------------------------------------------------------------
CREATE TABLE events (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  slug            TEXT NOT NULL UNIQUE,
  city            TEXT NOT NULL,
  starts_at       TEXT NOT NULL,
  ends_at         TEXT,
  venue_id        TEXT REFERENCES venues(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft','announced','live','completed','archived')),
  hero_image      TEXT,
  eventbrite_url  TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
  deleted_at      TEXT
);
CREATE INDEX idx_events_org    ON events(organization_id)   WHERE deleted_at IS NULL;
CREATE INDEX idx_events_venue  ON events(venue_id)          WHERE deleted_at IS NULL;
CREATE INDEX idx_events_status ON events(status, starts_at) WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- sponsors — sponsor wall entries. event_id NULL = season-wide sponsor.
-- -----------------------------------------------------------------------------
CREATE TABLE sponsors (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  event_id        TEXT REFERENCES events(id) ON DELETE SET NULL,
  name            TEXT NOT NULL,
  logo_url        TEXT NOT NULL,
  tier            TEXT NOT NULL
                    CHECK (tier IN ('venue','equipment','brand','presenting','associate','activation')),
  created_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now','subsec')),
  deleted_at      TEXT
);
CREATE INDEX idx_sponsors_org   ON sponsors(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_sponsors_event ON sponsors(event_id)        WHERE deleted_at IS NULL;
CREATE INDEX idx_sponsors_tier  ON sponsors(tier)            WHERE deleted_at IS NULL;

-- =============================================================================
-- Open questions for Auri (do not merge until resolved)
-- =============================================================================
-- 1. Tenancy column: this draft assumes organization_id (the PCG ops org).
--    If MP tables should hang off client_id (the Fusion CRM client) or both,
--    rename / add the column before applying.
--
-- 2. updated_at auto-touch: SQLite has no ON UPDATE trigger by default.
--    Should the Rust model set updated_at on every UPDATE, or do we add
--    AFTER UPDATE triggers per table? Match existing pcg-cc-mcp convention.
--
-- 3. Sponsor tier enum: the list above merges §4.1 ("venue|equipment|brand|
--    presenting") with §4.2 brand tiers ("title|presenting|associate|
--    activation"). Confirm the canonical set or split into two columns.
--
-- 4. Should sponsors be soft-deletable, or hard-delete only? (Drafted soft.)
