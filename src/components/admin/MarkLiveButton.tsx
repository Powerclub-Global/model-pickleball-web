import { useState } from 'react';

type Props = {
  streamId: string;
  lookId: string;
  isLive: boolean;
};

export default function MarkLiveButton({ streamId, lookId, isLive }: Props) {
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState('');

  async function onClick() {
    setErr('');
    setPending(true);
    try {
      const res = await fetch(`/api/admin/streams/${streamId}/appearances`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ look_id: lookId }),
      });
      const body = await res.json();
      if (!res.ok || !body.ok) {
        setErr(body.error ?? `failed (${res.status})`);
      } else {
        window.location.reload();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'network error');
    } finally {
      setPending(false);
    }
  }

  if (isLive) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        ON STAGE
      </span>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wide bg-pink-500 hover:bg-pink-400 text-white rounded disabled:opacity-50"
      >
        {pending ? 'Marking…' : 'Mark Live'}
      </button>
      {err && <span className="text-xs text-rose-400">{err}</span>}
    </div>
  );
}
