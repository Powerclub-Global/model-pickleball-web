// Mock data seed for the Phase D test run.
//
// Recreates the May 24, 2026 Sip & Pickle Wynwood / Quiala Collection
// showcase from the MVI_1908 footage as Brand + Products + Show +
// ShowSegments. Idempotent: re-running upserts by slug/sku.
//
// Usage:
//   pnpm exec tsx prisma/seed-mock.ts
//
// Requires DATABASE_URL set (via vercel env pull → .env.local) and the
// schema already migrated.
//
// After seeding:
//   - Visit /admin/shows → "Sip & Pickle Wynwood — Volition Collection"
//   - Open the show → press "Go live" (status flips to LIVE)
//   - Open control → 8 product cards appear under the Quiala Collection segment
//   - Click Pin on a card → it shows on /live within ~2s via SSE

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Each product mirrors a look that walks in the MVI_1908 footage. Image URLs
// are intentionally placeholder-friendly — the ShoppingRail falls back to a
// neutral icon when image_urls is empty. Phase 2 (when real shoot photos are
// in Cloudflare R2 or similar) replaces these with the actual product photos.
const PRODUCTS = [
  {
    sku: "QC-OPENER-BLK",
    name: "Volition Opener — Black Strapped",
    description:
      "Strapless black one-piece with thigh-high lace-up boots. The walk that opened the Wynwood showcase.",
    price_cents: 18500,
    inventory: 8,
  },
  {
    sku: "QC-HERO-YEL",
    name: "Volition Sport Set — Sunburst Yellow",
    description:
      "Yellow high-waist shorts paired with the signature white crop. Worn for the hero walk.",
    price_cents: 29500,
    inventory: 12,
  },
  {
    sku: "QC-CAP-WHT",
    name: "Volition Pool Bikini — Captain White",
    description: "Triangle bikini with white knee-high boots and captain's cap.",
    price_cents: 24500,
    inventory: 6,
  },
  {
    sku: "QC-SPORT-BLK",
    name: "Volition Court Set — Court Black",
    description: "Black sports bra + black leggings — pickleball-to-runway.",
    price_cents: 21500,
    inventory: 14,
  },
  {
    sku: "QC-NUDE-WRAP",
    name: "Volition Wrap Bikini — Nude Sand",
    description: "Soft-tone wrap bikini with crisscross back tie.",
    price_cents: 18900,
    inventory: 9,
  },
  {
    sku: "QC-HAT-CREAM",
    name: "Volition Hat + Bikini — Cream Stack",
    description: "Floppy cream hat over the nude strappy bikini.",
    price_cents: 27000,
    inventory: 4,
  },
  {
    sku: "QC-COURT-GRN",
    name: "Volition Court Set — Wynwood Green",
    description: "Olive shorts + cropped white tee. End-of-runway favorite.",
    price_cents: 24500,
    inventory: 11,
  },
  {
    sku: "QC-HERO-WHT",
    name: "Volition Signature Bikini — Showcase White",
    description:
      "The closing-walk hero piece. White bikini with high-cut bottoms and the signature Volition embroidery.",
    price_cents: 21500,
    inventory: 5,
  },
];

async function main() {
  console.log("Seeding mock data for Sip & Pickle Wynwood test run…");

  // 1. Brand
  const brand = await prisma.brand.upsert({
    where: { slug: "quiala-collection" },
    update: {
      name: "Quiala Collection",
      tagline: "Designer swim + sport by Quiala — debuted Volition at Sip & Pickle Wynwood, May 2026.",
      bio: "Quiala Collection is the Volition Series — court-to-pool fashion designed for elite athletes and the women who watch them play. Premiered at Sip & Pickle Wynwood, May 24, 2026.",
      instagram: "https://instagram.com/quialacollection",
    },
    create: {
      slug: "quiala-collection",
      name: "Quiala Collection",
      tagline:
        "Designer swim + sport by Quiala — debuted Volition at Sip & Pickle Wynwood, May 2026.",
      bio: "Quiala Collection is the Volition Series — court-to-pool fashion designed for elite athletes and the women who watch them play. Premiered at Sip & Pickle Wynwood, May 24, 2026.",
      instagram: "https://instagram.com/quialacollection",
    },
  });
  console.log(`  brand: ${brand.name} (${brand.id})`);

  // 2. Products
  for (const p of PRODUCTS) {
    await prisma.product.upsert({
      where: { brand_id_sku: { brand_id: brand.id, sku: p.sku } },
      update: {
        name: p.name,
        description: p.description,
        price_cents: p.price_cents,
        inventory: p.inventory,
        status: "ACTIVE",
        image_urls: [],
      },
      create: {
        brand_id: brand.id,
        sku: p.sku,
        name: p.name,
        description: p.description,
        price_cents: p.price_cents,
        currency: "USD",
        inventory: p.inventory,
        status: "ACTIVE",
        image_urls: [],
      },
    });
  }
  console.log(`  products: ${PRODUCTS.length}`);

  // 3. Show — points at the env-configured Live Input UID. Make sure
  //    CF_STREAM_LIVE_INPUT_ID is set in .env.local before running.
  const liveInputId =
    process.env.CF_STREAM_LIVE_INPUT_ID ?? "PLACEHOLDER-RUN-PROVISION-SCRIPT";
  if (liveInputId === "PLACEHOLDER-RUN-PROVISION-SCRIPT") {
    console.warn(
      "  ⚠ CF_STREAM_LIVE_INPUT_ID not set. Show seeded with placeholder UID — "
        + "run scripts/provision-cf-live-input.mjs and then update the show via /admin."
    );
  }

  const showStart = new Date("2026-05-24T18:00:00-04:00"); // Sat May 24, 6pm ET
  const show = await prisma.show.upsert({
    where: { slug: "sip-and-pickle-wynwood-2026-05-24" },
    update: {
      title: "Sip & Pickle Wynwood",
      subtitle: "Volition Collection by Quiala",
      live_input_id: liveInputId,
      starts_at: showStart,
      status: "SCHEDULED",
    },
    create: {
      slug: "sip-and-pickle-wynwood-2026-05-24",
      title: "Sip & Pickle Wynwood",
      subtitle: "Volition Collection by Quiala",
      live_input_id: liveInputId,
      starts_at: showStart,
      status: "SCHEDULED",
    },
  });
  console.log(`  show: ${show.title} (${show.id})  status=${show.status}`);

  // 4. Single ShowSegment covering the whole Quiala Collection block. (The
  //    MVI_1908 footage is one continuous Quiala walk; we'd add more segments
  //    if other brands were on the bill.)
  //
  //    Remove + recreate to ensure idempotency on re-run.
  await prisma.showSegment.deleteMany({ where: { show_id: show.id } });
  const segment = await prisma.showSegment.create({
    data: {
      show_id: show.id,
      brand_id: brand.id,
      starts_at: showStart,
      duration_s: 45 * 60, // 45 min — the actual show was ~8 min but the cockpit
                            // segment length is just a UX hint for the lineup widget.
      order: 0,
      notes: "Quiala Collection — Volition opener through closing walks (9 looks).",
    },
  });
  console.log(`  segment: ${segment.id} (Quiala block, ${segment.duration_s / 60} min)`);

  console.log("");
  console.log("Done. Next steps:");
  console.log("  1. visit /admin → sign in");
  console.log("  2. visit /admin/shows → click into the Sip & Pickle show");
  console.log("  3. press \"Go live\" — status flips to LIVE");
  console.log("  4. visit /admin/shows/[id]/control — pin products as walks happen");
  console.log("  5. visit /live in another browser/window — watch products appear on the rail");
  console.log("");
  console.log("OBS tip (live-simulation mode):");
  console.log("  OBS → Sources → + → Media Source → MVI_1908_corrected.MP4");
  console.log("  set Loop = true, Restart playback when source becomes active = true");
  console.log("  use the Cloudflare Stream RTMPS URL from the provision script output");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
