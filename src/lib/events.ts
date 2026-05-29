export type TourStop = {
  slug: 'new-york' | 'los-angeles' | 'miami';
  city: string;
  cityShort: string;
  date: string;
  dateLabel: string;
  venue: string;
  venueBlurb: string;
  venueImage: string;
  eventbriteUrl?: string;
  heroLabel: string;
};

export const TOUR_STOPS: TourStop[] = [
  {
    slug: 'new-york',
    city: 'New York City',
    cityShort: 'NYC',
    date: '2026-09-12',
    dateLabel: 'September 12, 2026',
    venue: 'Life Time Pickleball at Penn 1',
    venueBlurb:
      'Located in the heart of Manhattan, Life Time Pickleball at Penn 1 sets the standard for urban luxury sports.',
    venueImage: '/assets/venues/life-time-penn1.jpg',
    heroLabel: 'TOUR STOP 01',
  },
  {
    slug: 'los-angeles',
    city: 'Los Angeles',
    cityShort: 'LA',
    date: '2026-10-17',
    dateLabel: 'October 17, 2026',
    venue: 'Calabasas Pickleball Club',
    venueBlurb:
      'A premier destination where sport, lifestyle, and community converge.',
    venueImage: '/assets/venues/calabasas-pickleball-club.jpg',
    heroLabel: 'TOUR STOP 02',
  },
  {
    slug: 'miami',
    city: 'Miami',
    cityShort: 'MIA',
    date: '2026-11-29',
    dateLabel: 'November 29, 2026',
    venue: 'Wynwood Marketplace · Sip & Pickle',
    venueBlurb:
      'The ultimate venue for Model Pickleball. Located in the heart of Wynwood, this vibrant space sets the stage for top models, influencers, and pickleball enthusiasts.',
    venueImage: '/assets/venues/sip-and-pickle-aerial.jpg',
    heroLabel: 'TOUR STOP 03 · SEASON FINALE',
  },
];

export const PAST_EVENTS = [
  {
    city: 'Miami',
    date: '2025-05-25',
    dateLabel: 'May 25, 2025',
    venue: 'Wynwood Marketplace · Sip & Pickle',
    label: 'INAUGURAL EDITION',
    note: 'Official kickoff of Swim Week Miami 2025.',
  },
  {
    city: 'Miami',
    date: '2025-11-30',
    dateLabel: 'November 30, 2025',
    venue: 'Wynwood Marketplace · Sip & Pickle',
    label: 'ART BASEL EDITION',
    note: 'Held during Miami Art Week, the official Art Basel fashion-sport crossover.',
  },
];

export const SPONSORS = [
  { name: 'Sip & Pickle', logo: '/assets/sponsors/sip-and-pickle-white.png', tier: 'venue' },
  { name: 'Wynwood Marketplace', logo: '/assets/sponsors/wynwood-marketplace.png', tier: 'venue' },
  { name: 'Life Time', logo: '/assets/sponsors/life-time.png', tier: 'venue' },
  { name: 'Calabasas Pickleball Club', logo: '/assets/sponsors/calabasas-pickleball-club.png', tier: 'venue' },
  { name: 'Selkirk', logo: '/assets/sponsors/selkirk.png', tier: 'equipment' },
  { name: 'Casamigos', logo: '/assets/sponsors/casamigos.png', tier: 'brand' },
  { name: 'Lifeway', logo: '/assets/sponsors/lifeway.png', tier: 'brand' },
];

export const FIRST_STOP_DATE_ISO = TOUR_STOPS[0].date;

// ============================================================================
// DB-backed loaders (PR #12) — query mp_events and merge with the static
// arrays above. Pages call these from their frontmatter; if the DB is empty
// or unreachable, the static fallback is used so marketing pages never break.
// ============================================================================

import { asc, desc, inArray } from 'drizzle-orm';
import { db, schema } from '~/lib/db/client';

export type PastEvent = (typeof PAST_EVENTS)[number];

function fmtDate(ms: number): { date: string; dateLabel: string } {
  const d = new Date(ms);
  return {
    date: d.toISOString().slice(0, 10),
    dateLabel: d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
  };
}

/**
 * Returns the upcoming tour stops, merging DB rows (status announced/live)
 * over the static TOUR_STOPS array by slug. Static stays as the source of
 * truth for visual assets (venueImage, venueBlurb) — DB only overrides
 * scalar fields the admin can edit (title, ticket_url, dates).
 */
export async function loadTourStops(): Promise<TourStop[]> {
  try {
    const rows = await db
      .select()
      .from(schema.mpEvents)
      .where(inArray(schema.mpEvents.status, ['announced', 'live']))
      .orderBy(asc(schema.mpEvents.startsAt));
    if (rows.length === 0) return TOUR_STOPS;
    const bySlug = new Map(TOUR_STOPS.map((s) => [s.slug, s] as const));
    return rows.map((row) => {
      const fallback = bySlug.get(row.slug as TourStop['slug']);
      const { dateLabel, date } = fmtDate(row.startsAt);
      const base: TourStop = fallback ?? {
        slug: row.slug as TourStop['slug'],
        city: row.title,
        cityShort: row.slug.toUpperCase().slice(0, 3),
        date,
        dateLabel,
        venue: '',
        venueBlurb: '',
        venueImage: '',
        heroLabel: 'TOUR STOP',
      };
      return {
        ...base,
        date,
        dateLabel,
        city: row.title || base.city,
        eventbriteUrl: row.ticketUrl ?? base.eventbriteUrl,
      };
    });
  } catch {
    return TOUR_STOPS;
  }
}

export async function loadPastEvents(): Promise<PastEvent[]> {
  try {
    const rows = await db
      .select()
      .from(schema.mpEvents)
      .where(inArray(schema.mpEvents.status, ['completed', 'archived']))
      .orderBy(desc(schema.mpEvents.startsAt));
    if (rows.length === 0) return PAST_EVENTS;
    return rows.map((row) => {
      const { dateLabel, date } = fmtDate(row.startsAt);
      return {
        city: row.title,
        date,
        dateLabel,
        venue: '',
        label: row.status.toUpperCase(),
        note: '',
      } satisfies PastEvent;
    });
  } catch {
    return PAST_EVENTS;
  }
}
