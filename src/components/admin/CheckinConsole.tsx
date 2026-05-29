import { useEffect, useRef, useState } from 'react';

type Attendee = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  tier: string;
  qr_token: string;
  checked_in_at: number | null;
  source_platform: string;
};

type Toast = { kind: 'ok' | 'warn' | 'err'; message: string } | null;

type Props = {
  eventSlug: string;
  eventId: string;
};

function nameOf(a: Attendee): string {
  const n = `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim();
  return n || a.email;
}

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export default function CheckinConsole({ eventSlug, eventId }: Props) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Attendee[]>([]);
  const [recent, setRecent] = useState<Attendee[]>([]);
  const [toast, setToast] = useState<Toast>(null);
  const [walkinOpen, setWalkinOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastFetched = useRef<string>('');

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const handle = setTimeout(async () => {
      const url = `/api/admin/attendees/search?event_slug=${encodeURIComponent(
        eventSlug,
      )}&q=${encodeURIComponent(q)}`;
      if (lastFetched.current === url) return;
      lastFetched.current = url;
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const body = await res.json();
        setItems(body.items ?? []);
      } catch {
        /* ignore */
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [q, eventSlug]);

  function flash(t: Exclude<Toast, null>) {
    setToast(t);
    setTimeout(() => setToast(null), 3500);
  }

  async function checkIn(a: Attendee) {
    const res = await fetch(`/api/admin/attendees/${a.id}/checkin`, { method: 'POST' });
    const body = await res.json();
    if (!res.ok) {
      flash({ kind: 'err', message: body.error ?? 'check-in failed' });
      return;
    }
    if (body.alreadyCheckedIn) {
      flash({ kind: 'warn', message: `${nameOf(a)} already checked in` });
    } else {
      flash({ kind: 'ok', message: `Checked in ${nameOf(a)}` });
    }
    setRecent((prev) => [
      { ...a, checked_in_at: body.attendee.checked_in_at },
      ...prev.filter((p) => p.id !== a.id),
    ].slice(0, 8));
    setItems((prev) =>
      prev.map((p) => (p.id === a.id ? { ...p, checked_in_at: body.attendee.checked_in_at } : p)),
    );
  }

  async function onScan(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    // Try scan endpoint first (token lookup). If 404, fall back to first search result.
    const scanRes = await fetch('/api/admin/checkin/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ qr_token: q.trim() }),
    });
    if (scanRes.ok) {
      const body = await scanRes.json();
      const a: Attendee = {
        id: body.attendee.id,
        email: body.attendee.email,
        first_name: body.attendee.first_name ?? null,
        last_name: body.attendee.last_name ?? null,
        tier: body.attendee.tier ?? 'general',
        qr_token: q.trim(),
        checked_in_at: body.attendee.checked_in_at ?? null,
        source_platform: 'scan',
      };
      flash(body.alreadyCheckedIn
        ? { kind: 'warn', message: `${a.email} already checked in` }
        : { kind: 'ok', message: `Checked in ${a.email}` });
      setRecent((prev) => [a, ...prev.filter((p) => p.id !== a.id)].slice(0, 8));
      setQ('');
      searchRef.current?.focus();
      return;
    }
    if (items.length > 0 && !items[0].checked_in_at) {
      await checkIn(items[0]);
      setQ('');
      searchRef.current?.focus();
    }
  }

  async function onWalkin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      event_id: eventId,
      email: String(fd.get('email') ?? ''),
      first_name: String(fd.get('first_name') ?? ''),
      last_name: String(fd.get('last_name') ?? ''),
      tier: String(fd.get('tier') ?? 'general') as 'general' | 'vip' | 'comp',
    };
    const res = await fetch('/api/admin/attendees/walkin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const out = await res.json();
    if (!res.ok) {
      flash({ kind: 'err', message: out.error ?? 'walk-in failed' });
      return;
    }
    flash({ kind: 'ok', message: `Added walk-in ${body.email}` });
    // immediately check them in
    await fetch(`/api/admin/attendees/${out.attendeeId}/checkin`, { method: 'POST' });
    setWalkinOpen(false);
    setQ('');
    (e.currentTarget as HTMLFormElement).reset();
    searchRef.current?.focus();
    // refresh list
    lastFetched.current = '';
    setQ('');
  }

  return (
    <div className="grid gap-6">
      {toast && (
        <div
          className={
            'fixed top-4 right-4 px-4 py-2 rounded text-sm font-semibold z-50 ' +
            (toast.kind === 'ok'
              ? 'bg-emerald-500 text-black'
              : toast.kind === 'warn'
                ? 'bg-amber-400 text-black'
                : 'bg-rose-500 text-white')
          }
        >
          {toast.message}
        </div>
      )}

      <form onSubmit={onScan} className="flex gap-2">
        <input
          ref={searchRef}
          type="text"
          inputMode="search"
          autoComplete="off"
          placeholder="Scan QR or type name / email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="flex-1 bg-zinc-800 border border-white/10 rounded px-4 py-3 text-base"
        />
        <button type="submit" className="px-4 py-3 bg-pink-500 hover:bg-pink-400 rounded text-sm font-semibold">
          Check in
        </button>
        <button
          type="button"
          onClick={() => setWalkinOpen((v) => !v)}
          className="px-4 py-3 bg-white/10 hover:bg-white/15 rounded text-sm"
        >
          + Walk-in
        </button>
      </form>

      {walkinOpen && (
        <form onSubmit={onWalkin} className="grid md:grid-cols-2 gap-3 mp-card">
          <input name="first_name" placeholder="First name" className="mp-input" />
          <input name="last_name" placeholder="Last name" className="mp-input" />
          <input name="email" type="email" required placeholder="Email" className="mp-input md:col-span-2" />
          <select name="tier" defaultValue="general" className="mp-input">
            <option value="general">general</option>
            <option value="vip">vip</option>
            <option value="comp">comp</option>
          </select>
          <div className="md:col-span-2">
            <button type="submit" className="mp-btn">Add + check in</button>
          </div>
        </form>
      )}

      <section>
        <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Matches</p>
        {items.length === 0 ? (
          <p className="text-sm text-white/40 italic">
            {q ? 'No matches.' : 'Search for an attendee or scan a QR.'}
          </p>
        ) : (
          <ul className="grid gap-2">
            {items.map((a) => (
              <li
                key={a.id}
                className={
                  'flex items-center justify-between border rounded px-4 py-3 ' +
                  (a.checked_in_at
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-white/10 bg-white/5')
                }
              >
                <div>
                  <p className="text-sm font-semibold">{nameOf(a)}</p>
                  <p className="text-xs text-white/50">
                    {a.email} · <span className="uppercase tracking-wide">{a.tier}</span> · {a.source_platform}
                  </p>
                </div>
                {a.checked_in_at ? (
                  <span className="text-xs text-emerald-400 font-semibold">
                    ✓ {timeAgo(a.checked_in_at)}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => checkIn(a)}
                    className="px-3 py-1 bg-pink-500 hover:bg-pink-400 rounded text-xs font-semibold"
                  >
                    Check in
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {recent.length > 0 && (
        <section>
          <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Recent check-ins</p>
          <ul className="grid gap-1 text-sm">
            {recent.map((a) => (
              <li key={a.id} className="flex justify-between text-white/70">
                <span>{nameOf(a)}</span>
                <span className="text-xs text-white/40">
                  {a.checked_in_at ? timeAgo(a.checked_in_at) : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
