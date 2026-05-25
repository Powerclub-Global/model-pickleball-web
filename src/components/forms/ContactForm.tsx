import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { Field, Success, SubmitButton, inputClass } from './form-ui';

const schema = z.object({
  first: z.string().min(1),
  last: z.string().min(1),
  company: z.string().optional(),
  email: z.string().email(),
  phone: z.string().min(7),
  instagram: z.string().optional(),
  website: z.string().url().optional().or(z.literal('')),
  inquiry: z.string().min(10, 'Tell us a bit more'),
});

type FormData = z.infer<typeof schema>;

export default function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setServerError('');
    const result = await submitForm('contact', data);
    if (result.ok) setSubmitted(true);
    else setServerError(result.error);
  }

  if (submitted) {
    return <Success title="Message received." body="Expect a reply within 3 business days. Faster routes: modelpickleball@gmail.com" />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-5">
      <Field label="First name" required error={errors.first?.message}>
        <input {...register('first')} className={inputClass} />
      </Field>
      <Field label="Last name" required error={errors.last?.message}>
        <input {...register('last')} className={inputClass} />
      </Field>
      <Field label="Company">
        <input {...register('company')} className={inputClass} />
      </Field>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" {...register('email')} className={inputClass} />
      </Field>
      <Field label="Phone" required error={errors.phone?.message}>
        <input type="tel" {...register('phone')} className={inputClass} />
      </Field>
      <Field label="Instagram handle">
        <input {...register('instagram')} className={inputClass} />
      </Field>
      <Field label="Website" error={errors.website?.message} className="md:col-span-2">
        <input type="url" {...register('website')} placeholder="https://" className={inputClass} />
      </Field>
      <Field label="Please tell us more about your inquiry" required error={errors.inquiry?.message} className="md:col-span-2">
        <textarea {...register('inquiry')} rows={6} className={inputClass} />
      </Field>
      {serverError && <p className="md:col-span-2 text-[var(--color-pink-bright)] text-sm">{serverError}</p>}
      <div className="md:col-span-2">
        <SubmitButton pending={isSubmitting}>Submit</SubmitButton>
      </div>
    </form>
  );
}
