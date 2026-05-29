import { useEffect, useRef, useState } from 'react';
import { Cart, logShoppingEvent, type CartItem } from './cart';

type ActivePiece = {
  id: string;
  name: string;
  thumbnailUrl: string | null;
  priceCents: number | null;
  shopifyProductId: string | null;
  ordinal: number;
};

type ActiveAppearance = {
  appearance_id: string;
  started_at: number;
  look: { id: string; ordinal: number; notes: string | null } | null;
  model: { firstName: string; lastName: string; stageName: string | null } | null;
  pieces: ActivePiece[];
};

type ActiveResponse = { ok: true; active: ActiveAppearance | null };

const POLL_MS = 3000;

function modelLabel(m: ActiveAppearance['model']): string {
  if (!m) return 'On stage';
  return m.stageName ?? `${m.firstName} ${m.lastName}`.trim();
}

function formatPrice(cents: number | null): string {
  if (cents == null) return '';
  return `$${(cents / 100).toFixed(0)}`;
}

export default function LiveOverlay({ streamId }: { streamId: string }) {
  const [active, setActive] = useState<ActiveAppearance | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const seenAppearances = useRef<Set<string>>(new Set());

  useEffect(() => {
    setCart(Cart.load());
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch(`/api/streams/${streamId}/active`);
        if (!res.ok) return;
        const body = (await res.json()) as ActiveResponse;
        if (cancelled) return;
        const next = body.active;
        setActive(next);
        if (next && !seenAppearances.current.has(next.appearance_id)) {
          seenAppearances.current.add(next.appearance_id);
          logShoppingEvent({
            streamId,
            appearanceId: next.appearance_id,
            kind: 'view',
          });
        }
      } catch {
        /* ignore */
      }
    }
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [streamId]);

  function onPillTap() {
    if (!active) return;
    setPanelOpen(true);
    logShoppingEvent({
      streamId,
      appearanceId: active.appearance_id,
      kind: 'tap',
    });
  }

  function onAdd(piece: ActivePiece) {
    if (!active) return;
    const items = Cart.add({
      pieceId: piece.id,
      name: piece.name,
      priceCents: piece.priceCents,
      thumbnailUrl: piece.thumbnailUrl,
      addedFromAppearance: active.appearance_id,
    });
    setCart(items);
    logShoppingEvent({
      streamId,
      appearanceId: active.appearance_id,
      kind: 'add_to_cart',
      valueCents: piece.priceCents ?? undefined,
      raw: { piece_id: piece.id },
    });
  }

  function onCheckout() {
    if (cart.length === 0) return;
    const totalCents = cart.reduce((s, i) => s + (i.priceCents ?? 0) * i.quantity, 0);
    logShoppingEvent({
      streamId,
      appearanceId: active?.appearance_id ?? null,
      kind: 'checkout_start',
      valueCents: totalCents,
    });
    // TODO: when brand Shopify domains are configured, hop to Storefront API
    // checkout URLs grouped by brand. For now, placeholder.
    window.alert(
      `Checkout stub — ${cart.length} item(s), ${formatPrice(totalCents)}. Real Shopify handoff lands when brand stores are configured.`,
    );
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + (i.priceCents ?? 0) * i.quantity, 0);

  return (
    <div className="pointer-events-none absolute inset-0">
      {/* Pill */}
      {active && !panelOpen && (
        <button
          type="button"
          onClick={onPillTap}
          className="pointer-events-auto absolute left-1/2 bottom-6 -translate-x-1/2 px-4 py-2 rounded-full bg-black/70 backdrop-blur text-white text-sm flex items-center gap-3 hover:bg-black/80 border border-white/20"
        >
          <span className="font-semibold">{modelLabel(active.model)}</span>
          {active.look && <span className="text-white/70">· LOOK {active.look.ordinal}</span>}
          <span className="text-white/60 text-xs">▸ {active.pieces.length} items</span>
        </button>
      )}

      {/* Cart pill */}
      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="pointer-events-auto absolute right-4 top-4 px-3 py-2 rounded-full bg-pink-500 text-white text-xs font-semibold hover:bg-pink-400"
        >
          {cartCount} item{cartCount === 1 ? '' : 's'} · {formatPrice(cartTotal)}
        </button>
      )}

      {/* Products panel */}
      {panelOpen && active && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-0 max-h-[60%] bg-zinc-950/95 backdrop-blur text-white border-t border-white/10">
          <div className="px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-white/40">
                Now on stage
              </p>
              <p className="text-sm font-semibold">{modelLabel(active.model)}</p>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="text-white/60 hover:text-white text-2xl leading-none"
            >
              ×
            </button>
          </div>
          <ul className="px-4 pb-4 space-y-2 overflow-y-auto max-h-[60vh]">
            {active.pieces.map((p) => (
              <li key={p.id} className="flex items-center gap-3 border-b border-white/5 py-2">
                {p.thumbnailUrl && (
                  <img src={p.thumbnailUrl} alt="" className="w-12 h-12 object-cover rounded" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{p.name}</p>
                  <p className="text-xs text-white/50">{formatPrice(p.priceCents)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onAdd(p)}
                  className="px-3 py-1 text-xs rounded bg-pink-500 hover:bg-pink-400"
                >
                  + Add
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <div className="pointer-events-auto absolute inset-y-0 right-0 w-full max-w-sm bg-zinc-950/95 backdrop-blur text-white border-l border-white/10 flex flex-col">
          <div className="px-4 py-3 flex items-center justify-between border-b border-white/10">
            <p className="text-sm font-semibold">Cart ({cartCount})</p>
            <button
              type="button"
              onClick={() => setCartOpen(false)}
              className="text-white/60 hover:text-white text-2xl leading-none"
            >
              ×
            </button>
          </div>
          <ul className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {cart.length === 0 && <li className="text-sm text-white/60">Cart is empty.</li>}
            {cart.map((item) => (
              <li key={item.pieceId} className="flex items-center gap-3">
                {item.thumbnailUrl && (
                  <img src={item.thumbnailUrl} alt="" className="w-12 h-12 object-cover rounded" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{item.name}</p>
                  <p className="text-xs text-white/50">
                    {formatPrice(item.priceCents)} × {item.quantity}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCart(Cart.remove(item.pieceId))}
                  className="text-white/40 hover:text-rose-400 text-xs"
                >
                  remove
                </button>
              </li>
            ))}
          </ul>
          <div className="px-4 py-3 border-t border-white/10 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-white/70">Subtotal</span>
              <span>{formatPrice(cartTotal)}</span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              disabled={cart.length === 0}
              className="w-full py-2 bg-pink-500 hover:bg-pink-400 rounded text-sm font-semibold disabled:opacity-40"
            >
              Checkout
            </button>
            <p className="text-[10px] text-white/40 text-center">
              Shopify handoff pending brand store configuration
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
