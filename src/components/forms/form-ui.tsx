import type { ReactNode } from 'react';
import { cn } from '~/lib/cn';

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="eyebrow block mb-2">
        {label}
        {required && <span className="text-[var(--color-pink)]"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="text-xs text-ink-400 mt-1 block">{hint}</span>}
      {error && <span className="text-xs text-[var(--color-pink-bright)] mt-1 block">{error}</span>}
    </label>
  );
}

export const inputClass =
  'w-full bg-transparent border border-ink-700 px-4 py-3 text-ink-50 placeholder:text-ink-500 focus:border-[var(--color-pink)] focus:outline-none transition-colors';

export function Success({ title, body }: { title: string; body: string }) {
  return (
    <div className="border border-[var(--color-pink)] bg-ink-900 p-8 text-center">
      <p className="eyebrow text-[var(--color-pink)] mb-4">Submitted</p>
      <h3 className="mb-3">{title}</h3>
      <p className="text-ink-200 leading-relaxed">{body}</p>
    </div>
  );
}

export function SubmitButton({
  children,
  pending,
}: {
  children: ReactNode;
  pending?: boolean;
}) {
  return (
    <button type="submit" className="cta-primary w-full md:w-auto" disabled={pending}>
      {pending ? 'Submitting…' : children}
    </button>
  );
}
