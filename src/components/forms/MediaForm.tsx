import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { Field, Success, SubmitButton, inputClass } from './form-ui';

const schema = z.object({
  first: z.string().min(1),
  last: z.string().min(1),
  outlet: z.string().min(1, 'Outlet name required'),
  outlet_url: z.string().url('Valid URL required'),
  email: z.string().email(),
  phone: z.string().optional(),
  instagram: z.string().optional(),
  audience_size: z.enum(['<10k', '10-50k', '50-250k', '250k-1M', '1M+']),
  past_coverage_url: z.string().url('Valid URL required'),
  deliverable: z.string().min(1, 'Describe the deliverable'),
  city: z.enum(['new-york', 'los-angeles', 'miami', 'all']),
  equipment: z.enum(['photo', 'video', 'both', 'writing-only']),
});

type FormData = z.infer<typeof schema>;

export default function MediaForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setServerError('');
    const payload = { ...data, name: `${data.first} ${data.last}`.trim() };
    const result = await submitForm('media-credentials', payload);
    if (result.ok) setSubmitted(true);
    else setServerError(result.error);
  }

  if (submitted) {
    return (
      <Success
        title="Credential request received."
        body="We review credentials 14 days before each event. You'll hear from us with an approval or follow-up questions."
      />
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-5">
      <Field label="First name" required error={errors.first?.message}>
        <input {...register('first')} className={inputClass} />
      </Field>
      <Field label="Last name" required error={errors.last?.message}>
        <input {...register('last')} className={inputClass} />
      </Field>
      <Field label="Outlet" required error={errors.outlet?.message}>
        <input {...register('outlet')} className={inputClass} />
      </Field>
      <Field label="Outlet URL" required error={errors.outlet_url?.message}>
        <input type="url" {...register('outlet_url')} placeholder="https://" className={inputClass} />
      </Field>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" {...register('email')} className={inputClass} />
      </Field>
      <Field label="Phone">
        <input type="tel" {...register('phone')} className={inputClass} />
      </Field>
      <Field label="Instagram handle">
        <input {...register('instagram')} className={inputClass} />
      </Field>
      <Field label="Audience size" required error={errors.audience_size?.message}>
        <select {...register('audience_size')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="<10k">Under 10K</option>
          <option value="10-50k">10K–50K</option>
          <option value="50-250k">50K–250K</option>
          <option value="250k-1M">250K–1M</option>
          <option value="1M+">1M+</option>
        </select>
      </Field>
      <Field label="Past coverage URL" required error={errors.past_coverage_url?.message}>
        <input type="url" {...register('past_coverage_url')} placeholder="https://" className={inputClass} />
      </Field>
      <Field label="Preferred city" required error={errors.city?.message}>
        <select {...register('city')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="new-york">New York</option>
          <option value="los-angeles">Los Angeles</option>
          <option value="miami">Miami</option>
          <option value="all">All three</option>
        </select>
      </Field>
      <Field label="Equipment" required error={errors.equipment?.message}>
        <select {...register('equipment')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="photo">Photo only</option>
          <option value="video">Video only</option>
          <option value="both">Both</option>
          <option value="writing-only">Writing only (no camera)</option>
        </select>
      </Field>
      <Field label="Deliverable" required error={errors.deliverable?.message} hint="Feature piece · IG Reels · event recap · etc." className="md:col-span-2">
        <textarea {...register('deliverable')} rows={4} className={inputClass} />
      </Field>
      {serverError && <p className="md:col-span-2 text-[var(--color-pink-bright)] text-sm">{serverError}</p>}
      <div className="md:col-span-2">
        <SubmitButton pending={isSubmitting}>Request Credentials</SubmitButton>
      </div>
    </form>
  );
}
