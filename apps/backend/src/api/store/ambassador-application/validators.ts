import { z } from "@medusajs/framework/zod"
import { LandingAttributionSchema } from "../../../utils/attribution"

export const AMBASSADOR_COUNTRIES = ["US", "CA"] as const

export const StoreAmbassadorApplication = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  // Only the United States and Canada are paid in the pilot.
  country: z.enum(AMBASSADOR_COUNTRIES),
  // Links or handles: Instagram, TikTok, a blog, a café.
  where_you_share: z.string().trim().min(1).max(500),
  message: z.string().trim().max(2000).optional(),
  // Honeypot: real visitors never see this field, so any value means a bot.
  company_website: z.string().max(200).optional(),
  attribution: LandingAttributionSchema.optional(),
})

export type StoreAmbassadorApplicationType = z.infer<typeof StoreAmbassadorApplication>
