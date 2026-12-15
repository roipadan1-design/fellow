import { z } from 'zod'

const optionalCount = (max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max), {
      message: `A whole number from 1 to ${max}`,
    })

export const repertoireSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'At most 200 characters'),
  author_text: z.string().trim().max(200, 'At most 200 characters'),
  status: z.enum(['active', 'retired', 'touring_ready', 'desired']),
})

export const repertoireDetailsSchema = z.object({
  role_text: z.string().trim().max(200, 'At most 200 characters'),
  duration_min: optionalCount(1000),
  cast_size: optionalCount(500),
  tech_notes: z.string().trim().max(1000, 'At most 1000 characters'),
})

export const availabilitySchema = z
  .object({
    city: z.string().trim().min(1, 'City is required').max(120, 'At most 120 characters'),
    from_date: z.string().min(1, 'Start date is required'),
    until_date: z.string().min(1, 'End date is required'),
    note: z.string().trim().max(300, 'At most 300 characters'),
  })
  .refine((v) => v.until_date >= v.from_date, {
    message: 'The end date is before the start date',
    path: ['until_date'],
  })
