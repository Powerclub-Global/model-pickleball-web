export type CartItem = {
  pieceId: string;
  name: string;
  priceCents: number | null;
  thumbnailUrl: string | null;
  quantity: number;
  addedFromAppearance: string | null;
};

const KEY = 'mp_cart_v1';
const SESSION_KEY = 'mp_session_v1';

function loadCart(): CartItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function saveCart(items: CartItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* quota or disabled — ignore */
  }
}

export function getSessionId(): string {
  if (typeof localStorage === 'undefined') return 'no-session';
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export const Cart = {
  load: loadCart,
  add(item: Omit<CartItem, 'quantity'>): CartItem[] {
    const items = loadCart();
    const existing = items.find((i) => i.pieceId === item.pieceId);
    if (existing) existing.quantity += 1;
    else items.push({ ...item, quantity: 1 });
    saveCart(items);
    return items;
  },
  remove(pieceId: string): CartItem[] {
    const items = loadCart().filter((i) => i.pieceId !== pieceId);
    saveCart(items);
    return items;
  },
  clear(): void {
    saveCart([]);
  },
};

export async function logShoppingEvent(opts: {
  streamId: string;
  appearanceId: string | null;
  kind: 'view' | 'tap' | 'add_to_cart' | 'checkout_start' | 'order_placed';
  valueCents?: number;
  raw?: Record<string, unknown>;
}): Promise<void> {
  try {
    await fetch(`/api/streams/${opts.streamId}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session_id: getSessionId(),
        appearance_id: opts.appearanceId,
        kind: opts.kind,
        value_cents: opts.valueCents,
        raw: opts.raw,
      }),
      keepalive: true,
    });
  } catch {
    /* analytics best-effort */
  }
}
