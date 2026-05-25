// Public surface for tour data. Until pcg-cc-mcp ships
// GET /api/public/model-pickleball/{events,sponsors}, this module's
// exports come from events.bootstrap.ts. Flip PUBLIC_USE_API_EVENTS=true
// in .env to switch to the API at build time. Any API/parse error
// falls back to bootstrap so builds never fail because the backend is down.

import {
  BOOTSTRAP_PAST_EVENTS,
  BOOTSTRAP_SPONSORS,
  BOOTSTRAP_TOUR_STOPS,
} from './events.bootstrap';

// === UI types (consumed by .astro pages + components) ===

export type TourStop = {
  slug: string;
  city: string;
  cityShort: string;
  date: string;          // YYYY-MM-DD
  dateLabel: string;     // "September 12, 2026"
  venue: string;
  venueBlurb: string;
  venueImage: string;
  eventbriteUrl?: string;
  heroLabel: string;     // "TOUR STOP 01" / "... · SEASON FINALE"
};

export type PastEvent = {
  city: string;
  date: string;
  dateLabel: string;
  venue: string;
  label: string;
  note: string;
};

export type Sponsor = {
  name: string;
  logo: string;
  tier: string;          // 'venue' | 'equipment' | 'brand' | 'presenting' | ...
};

// === API row shapes (matches §4.1 schema in ARCHITECTURE.md) ===

type ApiVenue = {
  name: string;
  blurb: string | null;
  image: string | null;
};

type ApiEvent = {
  id: string;
  slug: string;
  city: string;
  starts_at: string;     // ISO timestamp
  ends_at: string | null;
  status: 'draft' | 'announced' | 'live' | 'completed' | 'archived';
  hero_image: string | null;
  venue: ApiVenue | null;
  eventbrite_url?: string | null;
};

type ApiSponsor = {
  name: string;
  logo_url: string;
  tier: string;
  event_id: string | null;
};

// === Adapters (API row → UI shape) ===

const CITY_SHORT: Record<string, string> = {
  'New York City': 'NYC',
  'Los Angeles': 'LA',
  Miami: 'MIA',
};

function shortCity(city: string): string {
  return CITY_SHORT[city] ?? city.toUpperCase().slice(0, 3);
}

const DATE_LABEL_FMT = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : DATE_LABEL_FMT.format(d);
}

function adaptEvent(row: ApiEvent, index: number, total: number): TourStop {
  const isFinale = index === total - 1;
  const num = String(index + 1).padStart(2, '0');
  return {
    slug: row.slug,
    city: row.city,
    cityShort: shortCity(row.city),
    date: row.starts_at.slice(0, 10),
    dateLabel: formatDateLabel(row.starts_at),
    venue: row.venue?.name ?? '',
    venueBlurb: row.venue?.blurb ?? '',
    venueImage: row.venue?.image ?? row.hero_image ?? '/assets/venues/placeholder.jpg',
    eventbriteUrl: row.eventbrite_url ?? undefined,
    heroLabel: isFinale ? `TOUR STOP ${num} · SEASON FINALE` : `TOUR STOP ${num}`,
  };
}

function adaptSponsor(row: ApiSponsor): Sponsor {
  return { name: row.name, logo: row.logo_url, tier: row.tier };
}

// === Build-time loader (env-flagged, fail-soft) ===

const API_BASE = import.meta.env.PUBLIC_API_BASE || 'http://localhost:3012';
const USE_API = import.meta.env.PUBLIC_USE_API_EVENTS === 'true';

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`);
    if (!res.ok) {
      console.warn(`[events] ${path} responded ${res.status}; using bootstrap`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[events] ${path} fetch failed (${msg}); using bootstrap`);
    return null;
  }
}

async function loadTourStops(): Promise<TourStop[]> {
  if (!USE_API) return BOOTSTRAP_TOUR_STOPS;
  const rows = await fetchJson<ApiEvent[]>('/api/public/model-pickleball/events');
  if (!rows || rows.length === 0) return BOOTSTRAP_TOUR_STOPS;
  const upcoming = rows
    .filter((r) => r.status === 'announced' || r.status === 'live')
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return upcoming.map((row, i) => adaptEvent(row, i, upcoming.length));
}

async function loadSponsors(): Promise<Sponsor[]> {
  if (!USE_API) return BOOTSTRAP_SPONSORS;
  const rows = await fetchJson<ApiSponsor[]>('/api/public/model-pickleball/sponsors');
  if (!rows || rows.length === 0) return BOOTSTRAP_SPONSORS;
  return rows.map(adaptSponsor);
}

// === Resolved at module load (build-time, evaluated once per build) ===

export const TOUR_STOPS: TourStop[] = await loadTourStops();
export const SPONSORS: Sponsor[] = await loadSponsors();
export const PAST_EVENTS: PastEvent[] = BOOTSTRAP_PAST_EVENTS; // not in Phase 1 API; bootstrap-only
export const FIRST_STOP_DATE_ISO: string = TOUR_STOPS[0]?.date ?? '';
