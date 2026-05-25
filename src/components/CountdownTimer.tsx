import { useEffect, useState } from 'react';

type Props = { targetIso: string; label?: string };

function diff(target: Date) {
  const ms = Math.max(0, target.getTime() - Date.now());
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return { days, hours, minutes, seconds };
}

export default function CountdownTimer({ targetIso, label = 'First stop' }: Props) {
  const target = new Date(targetIso);
  const [t, setT] = useState(() => diff(target));

  useEffect(() => {
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  const cell = (value: number, unit: string) => (
    <div className="flex flex-col items-center">
      <span className="font-display text-4xl md:text-6xl tabular-nums tracking-tight">
        {value.toString().padStart(2, '0')}
      </span>
      <span className="eyebrow mt-2">{unit}</span>
    </div>
  );

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="eyebrow">{label}</p>
      <div className="flex items-end gap-6 md:gap-10">
        {cell(t.days, 'Days')}
        <span className="font-display text-4xl md:text-6xl text-[var(--color-pink)]">:</span>
        {cell(t.hours, 'Hours')}
        <span className="font-display text-4xl md:text-6xl text-[var(--color-pink)]">:</span>
        {cell(t.minutes, 'Min')}
        <span className="font-display text-4xl md:text-6xl text-[var(--color-pink)]">:</span>
        {cell(t.seconds, 'Sec')}
      </div>
    </div>
  );
}
