import { ShoppingBag } from "lucide-react";
import type { LivePinnedProduct } from "@/lib/live-state";

function fmtPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function ShoppingRail({
  pinned,
  brandName,
}: {
  pinned: LivePinnedProduct[];
  brandName?: string;
}) {
  if (pinned.length === 0) {
    return (
      <div className="border border-dashed border-ink-800 bg-ink-900 p-8 text-center">
        <ShoppingBag size={20} className="text-ink-400 mx-auto mb-3" />
        <p className="font-display text-lg text-ink-50 mb-1">No looks pinned yet</p>
        <p className="text-ink-300 text-xs">
          Shop drops live as designers walk the runway. Stay tuned.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {brandName && (
        <p className="font-mono tracking-[0.3em] text-[10px] text-pink uppercase">
          {brandName} · On the runway
        </p>
      )}
      {pinned.map((p) => {
        const img = p.product.image_urls[0];
        const soldOut = p.product.status === "SOLD_OUT";
        const href = p.product.external_url
          ? p.product.external_url
          : `/brands/${p.product.brand.slug}/${p.product.id}`;
        return (
          <article
            key={p.pin_id}
            className="border border-ink-800 bg-ink-900 flex gap-4 p-4 group hover:border-pink/60 transition-colors"
          >
            <div className="relative w-24 h-24 flex-shrink-0 bg-black border border-ink-800 overflow-hidden">
              {img ? (
                // Plain <img> — Astro/React island context, no next/image
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={img}
                  alt={p.product.name}
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-ink-400">
                  <ShoppingBag size={20} />
                </div>
              )}
              {soldOut && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                  <span className="font-mono tracking-widest text-[9px] uppercase text-red-400 border border-red-400 px-2 py-0.5">
                    Sold out
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="font-mono tracking-widest text-[10px] text-ink-400 uppercase">
                {p.look_number ? `Look ${p.look_number} · ` : ""}
                {p.product.brand.name}
              </p>
              <p className="font-display text-base text-ink-50 leading-tight mt-1 truncate">
                {p.product.name}
              </p>
              <p className="font-mono tracking-widest text-xs text-pink uppercase mt-2">
                {fmtPrice(p.product.price_cents, p.product.currency)}
              </p>

              {!soldOut && p.product.inventory !== null && p.product.inventory <= 5 && (
                <p className="text-[10px] text-red-300 mt-1">
                  Only {p.product.inventory} left
                </p>
              )}

              <div className="mt-3">
                <a
                  href={href}
                  target={p.product.external_url ? "_blank" : undefined}
                  rel={p.product.external_url ? "noopener noreferrer" : undefined}
                  className={`inline-flex items-center gap-1.5 font-mono tracking-widest text-[10px] uppercase px-3 py-1.5 transition-colors ${
                    soldOut
                      ? "border border-ink-800 text-ink-400 pointer-events-none opacity-60"
                      : "bg-pink text-ink-950 hover:bg-pink-muted"
                  }`}
                >
                  {soldOut ? "Sold out" : "Shop the look"}
                </a>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
