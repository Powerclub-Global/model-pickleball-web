// Hardcoded source-of-truth for tour data, used at build time when
// PUBLIC_USE_API_EVENTS is unset/false OR when the API fetch fails.
//
// Until pcg-cc-mcp ships GET /api/public/model-pickleball/{events,sponsors},
// this is the only source. Keep it in sync with whatever Auri publishes
// in the admin panel later.

import type { PastEvent, Sponsor, TourStop } from './events';

export const BOOTSTRAP_TOUR_STOPS: TourStop[] = [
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

export const BOOTSTRAP_PAST_EVENTS: PastEvent[] = [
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

export const BOOTSTRAP_SPONSORS: Sponsor[] = [
  { name: 'Sip & Pickle', logo: '/assets/sponsors/sip-and-pickle-white.png', tier: 'venue' },
  { name: 'Wynwood Marketplace', logo: '/assets/sponsors/wynwood-marketplace.png', tier: 'venue' },
  { name: 'Life Time', logo: '/assets/sponsors/life-time.png', tier: 'venue' },
  { name: 'Calabasas Pickleball Club', logo: '/assets/sponsors/calabasas-pickleball-club.png', tier: 'venue' },
  { name: 'Selkirk', logo: '/assets/sponsors/selkirk.png', tier: 'equipment' },
  { name: 'Casamigos', logo: '/assets/sponsors/casamigos.png', tier: 'brand' },
  { name: 'Lifeway', logo: '/assets/sponsors/lifeway.png', tier: 'brand' },
];
