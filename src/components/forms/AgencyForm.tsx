import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { Field, Success, SubmitButton, inputClass } from './form-ui';

const schema = z.object({
  agency_name: z.string().min(1, 'Required'),
  contact_first: z.string().min(1, 'Required'),
  contact_last: z.string().min(1, 'Required'),
  title: z.string().optional(),
  email: z.string().email('Valid email required'),
  phone: z.string().min(7, 'Phone required'),
  instagram: z.string().optional(),
  models_interested: z.coerce.number().int().min(1).max(200),
  cities: z.array(z.string()).min(1, 'Pick at least one city'),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function AgencyForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { cities: [] } });

  async function onSubmit(data: FormData) {
    setServerError('');
    const result = await submitForm('agency', data);
    if (result.ok) setSubmitted(true);
    else setServerError(result.error);
  }

  if (submitted) {
    return <Success title="Agency interest received." body="We'll be in touch within 3 business days to share roster-upload instructions." />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-5">
      <Field label="Agency name" required error={errors.agency_name?.message} className="md:col-span-2">
        <input {...register('agency_name')} className={inputClass} />
      </Field>
      <Field label="Contact first name" required error={errors.contact_first?.message}>
        <input {...register('contact_first')} className={inputClass} />
      </Field>
      <Field label="Contact last name" required error={errors.contact_last?.message}>
        <input {...register('contact_last')} className={inputClass} />
      </Field>
      <Field label="Title" hint="Booker · Director · Owner · etc.">
        <input {...register('title')} className={inputClass} />
      </Field>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" {...register('email')} className={inputClass} />
      </Field>
      <Field label="Phone" required error={errors.phone?.message}>
        <input type="tel" {...register('phone')} className={inputClass} />
      </Field>
      <Field label="Agency Instagram">
        <input {...register('instagram')} placeholder="@agencyhandle" className={inputClass} />
      </Field>
      <Field label="Models interested" required error={errors.models_interested?.message}>
        <input type="number" min={1} max={200} {...register('models_interested')} className={inputClass} />
      </Field>
      <Field label="Cities of interest" required error={errors.cities?.message}>
        <div className="flex flex-wrap gap-3 text-ink-200 text-sm">
          {[
            { value: 'new-york', label: 'New York' },
            { value: 'los-angeles', label: 'Los Angeles' },
            { value: 'miami', label: 'Miami' },
          ].map((c) => (
            <label key={c.value} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" value={c.value} {...register('cities')} className="w-4 h-4 accent-[var(--color-pink)]" />
              {c.label}
            </label>
          ))}
        </div>
      </Field>
      <Field label="Notes" className="md:col-span-2">
        <textarea {...register('notes')} rows={4} className={inputClass} />
      </Field>
      {serverError && <p className="md:col-span-2 text-[var(--color-pink-bright)] text-sm">{serverError}</p>}
      <div className="md:col-span-2">
        <SubmitButton pending={isSubmitting}>Submit Agency Interest</SubmitButton>
      </div>
    </form>
  );
}
