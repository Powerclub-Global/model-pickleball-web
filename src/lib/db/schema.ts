import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, index, uniqueIndex, primaryKey } from 'drizzle-orm/sqlite-core';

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

// ============================================================================
// Shopping engine (ARCHITECTURE.md §9)
// ============================================================================

export const mpBrand = sqliteTable('mp_brand', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  contactEmail: text('contact_email'),
  shopifyDomain: text('shopify_domain'),
  shopifyStorefrontToken: text('shopify_storefront_token'),
  tier: text('tier', { enum: ['title', 'presenting', 'court', 'gifting'] }),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpModel = sqliteTable('mp_model', {
  id: text('id').primaryKey(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  stageName: text('stage_name'),
  agency: text('agency'),
  email: text('email'),
  phone: text('phone'),
  measurements: text('measurements'),
  socials: text('socials'),
  socialStats: text('social_stats'),
  availability: text('availability'),
  status: text('status', { enum: ['prospect', 'confirmed', 'alumni'] })
    .notNull()
    .default('prospect'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpCollection = sqliteTable(
  'mp_collection',
  {
    id: text('id').primaryKey(),
    brandId: text('brand_id')
      .notNull()
      .references(() => mpBrand.id),
    eventId: text('event_id').references(() => mpEvents.id),
    name: text('name').notNull(),
    uploadedAt: integer('uploaded_at'),
    createdAt: integer('created_at').notNull().default(nowMs),
  },
  (t) => ({
    brandIdx: index('mp_collection_brand_idx').on(t.brandId),
    eventIdx: index('mp_collection_event_idx').on(t.eventId),
  }),
);

export const mpPiece = sqliteTable('mp_piece', {
  id: text('id').primaryKey(),
  collectionId: text('collection_id')
    .notNull()
    .references(() => mpCollection.id),
  name: text('name').notNull(),
  shopifyProductId: text('shopify_product_id'),
  shopifyVariantId: text('shopify_variant_id'),
  thumbnailUrl: text('thumbnail_url'),
  priceCents: integer('price_cents'),
  createdAt: integer('created_at').notNull().default(nowMs),
});

export const mpLook = sqliteTable(
  'mp_look',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => mpEvents.id),
    ordinal: integer('ordinal').notNull(),
    modelId: text('model_id')
      .notNull()
      .references(() => mpModel.id),
    notes: text('notes'),
    createdAt: integer('created_at').notNull().default(nowMs),
  },
  (t) => ({
    eventOrdinalIdx: index('mp_look_event_ordinal_idx').on(t.eventId, t.ordinal),
  }),
);

export const mpLookPiece = sqliteTable(
  'mp_look_piece',
  {
    lookId: text('look_id')
      .notNull()
      .references(() => mpLook.id),
    pieceId: text('piece_id')
      .notNull()
      .references(() => mpPiece.id),
    ordinal: integer('ordinal').notNull().default(0),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.lookId, t.pieceId] }),
  }),
);

export const mpPieceAppearance = sqliteTable(
  'mp_piece_appearance',
  {
    id: text('id').primaryKey(),
    streamId: text('stream_id')
      .notNull()
      .references(() => mpStreams.id),
    lookId: text('look_id').references(() => mpLook.id),
    pieceId: text('piece_id')
      .notNull()
      .references(() => mpPiece.id),
    modelId: text('model_id')
      .notNull()
      .references(() => mpModel.id),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    vodStartMs: integer('vod_start_ms'),
    vodEndMs: integer('vod_end_ms'),
  },
  (t) => ({
    streamStartIdx: index('mp_piece_appearance_stream_start_idx').on(t.streamId, t.startedAt),
  }),
);

export const mpShoppingEvent = sqliteTable(
  'mp_shopping_event',
  {
    id: text('id').primaryKey(),
    appearanceId: text('appearance_id').references(() => mpPieceAppearance.id),
    sessionId: text('session_id').notNull(),
    kind: text('kind', {
      enum: ['view', 'tap', 'add_to_cart', 'checkout_start', 'order_placed'],
    }).notNull(),
    shopifyOrderId: text('shopify_order_id'),
    valueCents: integer('value_cents'),
    occurredAt: integer('occurred_at').notNull().default(nowMs),
    raw: text('raw'),
  },
  (t) => ({
    appearanceKindIdx: index('mp_shopping_event_appearance_kind_idx').on(t.appearanceId, t.kind),
  }),
);

// ============================================================================
// Ticketing (ARCHITECTURE.md §7)
// ============================================================================

export const mpTicketSource = sqliteTable(
  'mp_ticket_source',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => mpEvents.id),
    platform: text('platform', { enum: ['eventbrite', 'luma', 'partiful'] }).notNull(),
    externalId: text('external_id'),
    webhookSecret: text('webhook_secret'),
    createdAt: integer('created_at').notNull().default(nowMs),
  },
  (t) => ({
    eventPlatformIdx: index('mp_ticket_source_event_platform_idx').on(t.eventId, t.platform),
  }),
);

export const mpAttendee = sqliteTable(
  'mp_attendee',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => mpEvents.id),
    email: text('email').notNull(),
    firstName: text('first_name'),
    lastName: text('last_name'),
    phone: text('phone'),
    sourcePlatform: text('source_platform', {
      enum: ['eventbrite', 'luma', 'partiful', 'walkin', 'manual'],
    }).notNull(),
    sourceOrderId: text('source_order_id'),
    tier: text('tier', { enum: ['general', 'vip', 'comp'] }).notNull().default('general'),
    qrToken: text('qr_token').notNull().unique(),
    checkedInAt: integer('checked_in_at'),
    raw: text('raw'),
    createdAt: integer('created_at').notNull().default(nowMs),
  },
  (t) => ({
    eventEmailUq: uniqueIndex('mp_attendee_event_email_uq').on(t.eventId, t.email),
    eventCheckedInIdx: index('mp_attendee_event_checkedin_idx').on(t.eventId, t.checkedInAt),
  }),
);
