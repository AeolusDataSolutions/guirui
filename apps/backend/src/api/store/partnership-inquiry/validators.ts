import { z } from "@medusajs/framework/zod"

export const PARTNERSHIP_TYPES = [
  "cafe-feature",
  "tasting-popup",
  "sampling",
  "collaboration",
  "corporate-gifting",
  "creator",
  "other",
] as const

export const StorePartnershipInquiry = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  organization: z.string().min(1).max(160),
  partnership_types: z.array(z.enum(PARTNERSHIP_TYPES)).min(1).max(7),
  country: z.enum(["US", "CA", "Other"]).default("US"),
  city: z.string().max(120).optional(),
  website_or_social: z.string().max(300).optional(),
  audience_reach: z
    .enum(["under-1k", "1k-10k", "10k-50k", "over-50k", "not-sure"])
    .default("not-sure"),
  timeline: z.string().max(160).optional(),
  message: z.string().max(2000).optional(),
  marketing_consent: z.boolean().default(false),
  // Honeypot: real visitors never see this field, so any value means a bot.
  company_website: z.string().max(200).optional(),
})

export type StorePartnershipInquiryType = z.infer<typeof StorePartnershipInquiry>
