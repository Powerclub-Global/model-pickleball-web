import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

const nowMs = sql`(unixepoch() * 1000)`;

// ============================================================================
// Forms
// ============================================================================

export const newsletterSubscribers = sqliteTable(
  'newsletter_subscribers',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    source: text('source'),
    consentMarketing: integer('consent_marketing', { mode: 'boolean' }).notNull().default(false),
    turnstileToken: text('turnstile_token'),
    createdAt: integer('created_at').notNull().default(nowMs),
  },
  (t) => ({
    emailSourceUq: uniqueIndex('newsletter_subscribers_email_source_uq').on(t.email, t.source),
  }),
);

export const mpContactSubmissions = sqliteTable('mp_contact_submissions', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  payload: text('payload').notNull(),
  turnstileToken: text('turnstile_token'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpRegistrations = sqliteTable('mp_registrations', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['model', 'agency'] }).notNull(),
  email: text('email').notNull(),
  payload: text('payload').notNull(),
  turnstileToken: text('turnstile_token'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpInquiries = sqliteTable('mp_inquiries', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['brand', 'sponsor', 'media', 'venue'] }).notNull(),
  email: text('email').notNull(),
  payload: text('payload').notNull(),
  turnstileToken: text('turnstile_token'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

// ============================================================================
// Events
// ============================================================================

export const mpVenues = sqliteTable('mp_venues', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  region: text('region'),
  capacity: integer('capacity'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpEvents = sqliteTable(
  'mp_events',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    venueId: text('venue_id').references(() => mpVenues.id),
    startsAt: integer('starts_at').notNull(),
    endsAt: integer('ends_at'),
    status: text('status', {
      enum: ['draft', 'announced', 'live', 'completed', 'archived'],
    }).notNull(),
    heroImageUrl: text('hero_image_url'),
    ticketUrl: text('ticket_url'),
    createdAt: integer('created_at').notNull().default(nowMs),
    updatedAt: integer('updated_at').notNull().default(nowMs),
  },
  (t) => ({
    statusStartsIdx: index('mp_events_status_starts_idx').on(t.status, t.startsAt),
  }),
);

export const mpSponsors = sqliteTable('mp_sponsors', {
  id: text('id').primaryKey(),
  eventId: text('event_id').references(() => mpEvents.id),
  name: text('name').notNull(),
  tier: text('tier', { enum: ['title', 'presenting', 'court', 'gifting'] }).notNull(),
  logoUrl: text('logo_url'),
  linkUrl: text('link_url'),
  ordinal: integer('ordinal').notNull().default(0),
  createdAt: integer('created_at').notNull().default(nowMs),
});

// ============================================================================
// Streams (Wed skeleton — handlers deferred pending Auri Q5/Q6)
// ============================================================================

export const mpStreams = sqliteTable('mp_streams', {
  id: text('id').primaryKey(),
  eventId: text('event_id').references(() => mpEvents.id),
  provider: text('provider', { enum: ['cloudflare', 'mux'] }).notNull(),
  providerInputId: text('provider_input_id'),
  playbackUrl: text('playback_url'),
  state: text('state', { enum: ['idle', 'live', 'ended'] }).notNull(),
  startedAt: integer('started_at'),
  endedAt: integer('ended_at'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpTagEvents = sqliteTable(
  'mp_tag_events',
  {
    id: text('id').primaryKey(),
    streamId: text('stream_id')
      .notNull()
      .references(() => mpStreams.id),
    occurredAt: integer('occurred_at').notNull(),
    kind: text('kind', { enum: ['product', 'segment', 'cta'] }).notNull(),
    payload: text('payload').notNull(),
  },
  (t) => ({
    streamOccurredIdx: index('mp_tag_events_stream_occurred_idx').on(t.streamId, t.occurredAt),
  }),
);
