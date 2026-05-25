import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { Field, Success, SubmitButton, inputClass } from './form-ui';

const schema = z.object({
  venue: z.string().min(1),
  city: z.string().min(1),
  court_count: z.coerce.number().int().min(1),
  court_type: z.enum(['indoor', 'outdoor', 'both']),
  capacity: z.coerce.number().int().min(1),
  contact_first: z.string().min(1),
  contact_last: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(7),
  availability: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function VenueForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setServerError('');
    const { venue, ...rest } = data;
    const payload = { ...rest, venue_name: venue };
    const result = await submitForm('venue-inquiry', payload);
    if (result.ok) setSubmitted(true);
    else setServerError(result.error);
  }

  if (submitted) {
    return <Success title="Pitch received." body="Our production team will review and follow up within 5 business days." />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-5">
      <Field label="Venue name" required error={errors.venue?.message}>
        <input {...register('venue')} className={inputClass} />
      </Field>
      <Field label="City" required error={errors.city?.message}>
        <input {...register('city')} className={inputClass} />
      </Field>
      <Field label="Court count" required error={errors.court_count?.message}>
        <input type="number" min={1} {...register('court_count')} className={inputClass} />
      </Field>
      <Field label="Court type" required error={errors.court_type?.message}>
        <select {...register('court_type')} className={inputClass} defaultValue="">
          <option value="" disabled>Select</option>
          <option value="indoor">Indoor</option>
          <option value="outdoor">Outdoor</option>
          <option value="both">Both</option>
        </select>
      </Field>
      <Field label="Capacity" required error={errors.capacity?.message}>
        <input type="number" min={1} {...register('capacity')} className={inputClass} />
      </Field>
      <Field label="Availability" hint="Dates / windows when your venue could host">
        <input {...register('availability')} className={inputClass} />
      </Field>
      <Field label="Contact first" required error={errors.contact_first?.message}>
        <input {...register('contact_first')} className={inputClass} />
      </Field>
      <Field label="Contact last" required error={errors.contact_last?.message}>
        <input {...register('contact_last')} className={inputClass} />
      </Field>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" {...register('email')} className={inputClass} />
      </Field>
      <Field label="Phone" required error={errors.phone?.message}>
        <input type="tel" {...register('phone')} className={inputClass} />
      </Field>
      {serverError && <p className="md:col-span-2 text-[var(--color-pink-bright)] text-sm">{serverError}</p>}
      <div className="md:col-span-2">
        <SubmitButton pending={isSubmitting}>Pitch Your Venue</SubmitButton>
      </div>
    </form>
  );
}
