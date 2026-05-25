import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitForm } from '~/lib/api';
import { Field, Success, SubmitButton, inputClass } from './form-ui';

const schema = z.object({
  first_name: z.string().min(1, 'Required'),
  last_name: z.string().min(1, 'Required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(7, 'Phone required'),
  instagram: z.string().min(1, 'Instagram handle required'),
  agency: z.string().optional(),
  city_preference: z.enum(['new-york', 'los-angeles', 'miami', 'any']),
  experience: z.enum(['never', 'novice', 'intermediate', 'advanced']),
  waiver_accepted: z.literal(true, { errorMap: () => ({ message: 'Waiver required' }) }),
  photo_release: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

export default function ModelRegistrationForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setServerError('');
    const result = await submitForm('model-registration', data);
    if (result.ok) setSubmitted(true);
    else setServerError(result.error);
  }

  if (submitted) {
    return (
      <Success
        title="You're on the list."
        body="Check your email for confirmation. We'll reach out with your tour stop details 30 days before the event."
      />
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid md:grid-cols-2 gap-5">
      <Field label="First name" required error={errors.first_name?.message}>
        <input {...register('first_name')} className={inputClass} />
      </Field>
      <Field label="Last name" required error={errors.last_name?.message}>
        <input {...register('last_name')} className={inputClass} />
      </Field>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" {...register('email')} className={inputClass} />
      </Field>
      <Field label="Phone" required error={errors.phone?.message}>
        <input type="tel" {...register('phone')} className={inputClass} />
      </Field>
      <Field label="Instagram handle" required error={errors.instagram?.message}>
        <input {...register('instagram')} placeholder="@yourhandle" className={inputClass} />
      </Field>
      <Field label="Agency" hint="Leave blank if free-agent">
        <input {...register('agency')} className={inputClass} />
      </Field>
      <Field label="Preferred tour stop" required error={errors.city_preference?.message}>
        <select {...register('city_preference')} className={inputClass} defaultValue="">
          <option value="" disabled>Select a city</option>
          <option value="new-york">New York — Sept 12</option>
          <option value="los-angeles">Los Angeles — Oct 17</option>
          <option value="miami">Miami — Nov 29</option>
          <option value="any">Any / open</option>
        </select>
      </Field>
      <Field label="Pickleball experience" required error={errors.experience?.message}>
        <select {...register('experience')} className={inputClass} defaultValue="">
          <option value="" disabled>Select your level</option>
          <option value="never">Never played</option>
          <option value="novice">Novice</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </Field>
      <Field label="" error={errors.waiver_accepted?.message} className="md:col-span-2">
        <label className="flex items-start gap-3 cursor-pointer text-ink-200 text-sm leading-relaxed">
          <input type="checkbox" {...register('waiver_accepted')} className="mt-1 w-4 h-4 accent-[var(--color-pink)]" />
          <span>
            I accept the player waiver, assume risk of participation, and understand Model Pickleball is a physical sport event. I agree to conduct myself professionally with all participants, sponsors, and staff.
          </span>
        </label>
      </Field>
      <Field label="" className="md:col-span-2">
        <label className="flex items-start gap-3 cursor-pointer text-ink-300 text-sm leading-relaxed">
          <input type="checkbox" {...register('photo_release')} className="mt-1 w-4 h-4 accent-[var(--color-pink)]" />
          <span>
            I consent to being photographed and recorded for event coverage and marketing use.
          </span>
        </label>
      </Field>
      {serverError && <p className="md:col-span-2 text-[var(--color-pink-bright)] text-sm">{serverError}</p>}
      <div className="md:col-span-2">
        <SubmitButton pending={isSubmitting}>Register to Play</SubmitButton>
      </div>
    </form>
  );
}
