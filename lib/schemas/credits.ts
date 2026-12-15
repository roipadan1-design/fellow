import { z } from 'zod'

export const creditSchema = z.object({
  role: z.string().min(1, 'Pick a role'),
  role_detail: z.string().trim().max(120, 'At most 120 characters'),
})

export const colleagueSchema = creditSchema.extend({
  who: z
    .string()
    .trim()
    .min(2, 'Type @handle or a full name')
    .max(120, 'At most 120 characters'),
})

export const productionSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'At most 200 characters'),
  year: z
    .string()
    .regex(/^$|^(19|20)\d{2}$/, 'Use a four-digit year'),
  discipline: z.string(),
  venue_text: z.string().trim().max(200, 'At most 200 characters'),
  city: z.string().trim().max(120, 'At most 120 characters'),
  source_url: z
    .string()
    .trim()
    .regex(/^$|^https?:\/\/.+/i, 'Start with http:// or https://'),
  description: z.string().trim().max(500, 'At most 500 characters'),
})

export type ProductionFormData = z.infer<typeof productionSchema>
