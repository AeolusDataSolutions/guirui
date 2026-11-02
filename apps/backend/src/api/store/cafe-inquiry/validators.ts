import { z } from "@medusajs/framework/zod"

export const StoreCafeInquiry = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  business_name: z.string().min(1).max(160),
  city: z.string().max(120).optional(),
  country: z.enum(["US", "CA", "Other"]).default("US"),
  monthly_volume: z
    .enum(["under-1kg", "1-5kg", "5-20kg", "over-20kg", "unsure"])
    .default("unsure"),
  grades_of_interest: z.array(z.string().max(40)).max(6).default([]),
  message: z.string().max(2000).optional(),
  marketing_consent: z.boolean().default(false),
})

export type StoreCafeInquiryType = z.infer<typeof StoreCafeInquiry>
