import { z } from 'zod';

export const eventInputSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, 'lowercase letters, numbers, hyphens only'),
  title: z.string().min(1),
  venue_id: z.string().optional().nullable(),
  starts_at: z.coerce.number().int(),
  ends_at: z.coerce.number().int().optional().nullable(),
  status: z.enum(['draft', 'announced', 'live', 'completed', 'archived']),
  hero_image_url: z.string().url().optional().or(z.literal('')),
  ticket_url: z.string().url().optional().or(z.literal('')),
});

export const brandInputSchema = z.object({
  name: z.string().min(1),
  contact_email: z.string().email().optional().or(z.literal('')),
  shopify_domain: z.string().optional().or(z.literal('')),
  shopify_storefront_token: z.string().optional().or(z.literal('')),
  tier: z.enum(['title', 'presenting', 'court', 'gifting']).optional().nullable(),
});

export const modelInputSchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  stage_name: z.string().optional().or(z.literal('')),
  agency: z.string().optional().or(z.literal('')),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  status: z.enum(['prospect', 'confirmed', 'alumni']).default('prospect'),
});

export const collectionInputSchema = z.object({
  brand_id: z.string().min(1),
  event_id: z.string().optional().nullable(),
  name: z.string().min(1),
});

export const pieceInputSchema = z.object({
  collection_id: z.string().min(1),
  name: z.string().min(1),
  thumbnail_url: z.string().url().optional().or(z.literal('')),
  price_cents: z.coerce.number().int().min(0).optional(),
  shopify_product_id: z.string().optional().or(z.literal('')),
  shopify_variant_id: z.string().optional().or(z.literal('')),
});

export const lookInputSchema = z.object({
  event_id: z.string().min(1),
  model_id: z.string().min(1),
  ordinal: z.coerce.number().int().min(1),
  notes: z.string().optional().or(z.literal('')),
});

export const lookPiecesInputSchema = z.object({
  piece_ids: z.array(z.string().min(1)).min(0).max(50),
});
