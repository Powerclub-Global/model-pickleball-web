import { useState } from 'react';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { inputClass } from '~/components/forms/form-ui';

const schema = z.object({ email: z.string().email() });

export default function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'pending' | 'ok' | 'err'>('idle');
  const [err, setErr] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ email });
    if (!parsed.success) {
      setErr('Enter a valid email.');
      setState('err');
      return;
    }
    setState('pending');
    const result = await submitForm('newsletter', { email });
    if (result.ok) {
      setState('ok');
    } else {
      setState('err');
      setErr(result.error);
    }
  }

  if (state === 'ok') {
    return <p className="text-sm text-[var(--color-pink-bright)]">You're in. Watch your inbox.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        required
        aria-label="Email address"
        className={`${inputClass} sm:flex-1`}
      />
      <button type="submit" className="cta-primary text-xs" disabled={state === 'pending'}>
        {state === 'pending' ? 'Subscribing…' : 'Subscribe'}
      </button>
      {state === 'err' && <span className="text-xs text-[var(--color-pink-bright)]">{err}</span>}
    </form>
  );
}
