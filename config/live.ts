// Configuration for the /live broadcast page.
//
// liveInputId + customerSubdomain are pulled from env so each environment
// (dev / preview / prod) can point at its own Cloudflare Stream resources.
// Featured brand / simulcast lists are static for now; they'll move to the
// DB in Phase 2 (Brand storefront pages).

export const liveConfig = {
  // Cloudflare Stream Live Input UID this site listens to. Created via
  // scripts/provision-cf-live-input.mjs.
  liveInputId: import.meta.env.CF_STREAM_LIVE_INPUT_ID ?? "",

  // Customer subdomain for player + HLS playback URLs. Shared with FFE since
  // they're on the same Cloudflare account.
  customerSubdomain:
    import.meta.env.PUBLIC_CF_STREAM_CUSTOMER_SUBDOMAIN ??
    "customer-pgpql92xumpqnyup.cloudflarestream.com",
};

export const simulcastDestinations = [
  {
    id: "youtube",
    name: "YouTube Live",
    handle: "@modelpickleball",
    url: "https://www.youtube.com/@modelpickleball/live",
    color: "#ff0033",
  },
  {
    id: "instagram",
    name: "Instagram Live",
    handle: "@modelpickleball",
    url: "https://instagram.com/modelpickleball",
    color: "#e1306c",
  },
  {
    id: "tiktok",
    name: "TikTok Live",
    handle: "@modelpickleball",
    url: "https://tiktok.com/@modelpickleball",
    color: "#25f4ee",
  },
] as const;

// Placeholder. Phase 2 wires this to the Brand table in Neon.
export const featuredBrands = [
  {
    slug: "tony-visions",
    name: "Tony Visions",
    tagline: "Designer eyewear by David Woods",
    href: "#",
  },
] as const;
