import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { Field, Success, SubmitButton, inputClass } from './form-ui';

const schema = z.object({
  brand: z.string().min(1, 'Required'),
  first: z.string().min(1, 'Required'),
  last: z.string().min(1, 'Required'),
  title: z.string().optional(),
  email: z.string().email(),
  phone: z.string().min(7),
  company_size: z.enum(['1-10', '11-50', '51-200', '201-1000', '1000+']),
  activation_interest: z.array(z.string()).min(1, 'Select at least one'),
  budget_tier: z.enum(['lt-10k', '10-25k', '25-50k', '50k+']),
  city: z.enum(['new-york', 'los-angeles', 'miami', 'all']),
  timeline: z.string().optional(),
  message: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const ACTIVATIONS = [
  'Title sponsor',
  'Presenting sponsor',
  'Court sponsor',
  'Court-side activation',
  'Product placement on players',
  'Gifting / in-kit placement',
  'Hospitality / VIP',
  'Digital / content integration',
];

export default function BrandInquiryForm({ sponsor }: { sponsor?: boolean }) {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { activation_interest: [] } });

  async function onSubmit(data: FormData) {
    setServerError('');
    const key = sponsor ? 'sponsor-inquiry' : 'brand-inquiry';
    const payload = { ...data, activation_interest: data.activation_interest.join(', ') };
    const result = await submitForm(key, payload);
    if (result.ok) setSubmitted(true);
    else setServerError(result.error);
  }

  if (submitted) {
    return (
      <Success
        title="Received."
        body="A member of our team will reply within 2 business days. Prefer to book time directly? Email modelpickleball@gmail.com to schedule."
      />
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-5">
      <Field label="Brand / Company" required error={errors.brand?.message} className="md:col-span-2">
        <input {...register('brand')} className={inputClass} />
      </Field>
      <Field label="First name" required error={errors.first?.message}>
        <input {...register('first')} className={inputClass} />
      </Field>
      <Field label="Last name" required error={errors.last?.message}>
        <input {...register('last')} className={inputClass} />
      </Field>
      <Field label="Title">
        <input {...register('title')} className={inputClass} />
      </Field>
      <Field label="Company size" required error={errors.company_size?.message}>
        <select {...register('company_size')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="1-10">1–10</option>
          <option value="11-50">11–50</option>
          <option value="51-200">51–200</option>
          <option value="201-1000">201–1,000</option>
          <option value="1000+">1,000+</option>
        </select>
      </Field>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" {...register('email')} className={inputClass} />
      </Field>
      <Field label="Phone" required error={errors.phone?.message}>
        <input type="tel" {...register('phone')} className={inputClass} />
      </Field>
      <Field label="Preferred city" required error={errors.city?.message}>
        <select {...register('city')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="new-york">New York — Sept 12</option>
          <option value="los-angeles">Los Angeles — Oct 17</option>
          <option value="miami">Miami — Nov 29</option>
          <option value="all">All three stops</option>
        </select>
      </Field>
      <Field label="Budget tier" required error={errors.budget_tier?.message}>
        <select {...register('budget_tier')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="lt-10k">Under 10K USD</option>
          <option value="10-25k">10K–25K USD</option>
          <option value="25-50k">25K–50K USD</option>
          <option value="50k+">50K+ USD</option>
        </select>
      </Field>
      <Field label="Activation interest" required error={errors.activation_interest?.message} className="md:col-span-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-ink-200 text-sm">
          {ACTIVATIONS.map((a) => (
            <label key={a} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" value={a} {...register('activation_interest')} className="w-4 h-4 accent-[var(--color-pink)]" />
              {a}
            </label>
          ))}
        </div>
      </Field>
      <Field label="Timeline" hint="When do you need to activate by?" className="md:col-span-2">
        <input {...register('timeline')} placeholder="e.g., before Miami Swim Week 2026" className={inputClass} />
      </Field>
      <Field label="Anything we should know?" className="md:col-span-2">
        <textarea {...register('message')} rows={5} className={inputClass} />
      </Field>
      {serverError && <p className="md:col-span-2 text-[var(--color-pink-bright)] text-sm">{serverError}</p>}
      <div className="md:col-span-2">
        <SubmitButton pending={isSubmitting}>{sponsor ? 'Request Sponsor Deck' : 'Request Proposal'}</SubmitButton>
      </div>
    </form>
  );
}
