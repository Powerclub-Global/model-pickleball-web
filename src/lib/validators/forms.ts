import { z } from 'zod';

// Newsletter: just email; client form sends { email }
export const newsletterSchema = z.object({
  email: z.string().email(),
  source: z.string().optional(),
  consent_marketing: z.boolean().optional(),
});
export type NewsletterPayload = z.infer<typeof newsletterSchema>;

// Contact: { first, last, company?, email, phone, instagram?, website?, inquiry }
export const contactSchema = z.object({
  first: z.string().min(1),
  last: z.string().min(1),
  company: z.string().optional(),
  email: z.string().email(),
  phone: z.string().min(7),
  instagram: z.string().optional(),
  website: z.string().url().or(z.literal('')).optional(),
  inquiry: z.string().min(10),
});
export type ContactPayload = z.infer<typeof contactSchema>;

// Model registration
export const modelRegistrationSchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(7),
  instagram: z.string().min(1),
  agency: z.string().optional(),
  city_preference: z.enum(['new-york', 'los-angeles', 'miami', 'any']),
  experience: z.enum(['never', 'novice', 'intermediate', 'advanced']),
  waiver_accepted: z.literal(true),
  photo_release: z.boolean().optional(),
});
export type ModelRegistrationPayload = z.infer<typeof modelRegistrationSchema>;

// Agency
export const agencySchema = z.object({
  agency_name: z.string().min(1),
  contact_first: z.string().min(1),
  contact_last: z.string().min(1),
  title: z.string().optional(),
  email: z.string().email(),
  phone: z.string().min(7),
  instagram: z.string().optional(),
  models_interested: z.coerce.number().int().min(1).max(200),
  cities: z.array(z.string()).min(1),
  notes: z.string().optional(),
});
export type AgencyPayload = z.infer<typeof agencySchema>;

// Brand / Sponsor inquiry (same shape; routed by endpoint)
export const brandInquirySchema = z.object({
  brand: z.string().min(1),
  first: z.string().min(1),
  last: z.string().min(1),
  title: z.string().optional(),
  email: z.string().email(),
  phone: z.string().min(7),
  company_size: z.enum(['1-10', '11-50', '51-200', '201-1000', '1000+']),
  activation_interest: z.string().min(1),
  budget_tier: z.enum(['lt-10k', '10-25k', '25-50k', '50k+']),
  city: z.enum(['new-york', 'los-angeles', 'miami', 'all']),
  timeline: z.string().optional(),
  message: z.string().optional(),
});
export type BrandInquiryPayload = z.infer<typeof brandInquirySchema>;

// Media credentials
export const mediaSchema = z.object({
  first: z.string().min(1),
  last: z.string().min(1),
  name: z.string().optional(),
  outlet: z.string().min(1),
  outlet_url: z.string().url(),
  email: z.string().email(),
  phone: z.string().optional(),
  instagram: z.string().optional(),
  audience_size: z.enum(['<10k', '10-50k', '50-250k', '250k-1M', '1M+']),
  past_coverage_url: z.string().url(),
  deliverable: z.string().min(1),
  city: z.enum(['new-york', 'los-angeles', 'miami', 'all']),
  equipment: z.enum(['photo', 'video', 'both', 'writing-only']),
});
export type MediaPayload = z.infer<typeof mediaSchema>;

// Venue
export const venueSchema = z.object({
  venue_name: z.string().min(1),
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
export type VenuePayload = z.infer<typeof venueSchema>;
