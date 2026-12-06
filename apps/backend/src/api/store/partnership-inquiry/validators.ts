import { z } from "@medusajs/framework/zod"
import { LandingAttributionSchema } from "../../../utils/attribution"
import {
  PARTNERSHIP_AUDIENCE_REACHES,
  PARTNERSHIP_COUNTRIES,
  PARTNERSHIP_TYPES,
} from "../../../modules/partnership/utils/constants"

export { PARTNERSHIP_TYPES }

export const StorePartnershipInquiry = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  organization: z.string().trim().min(1).max(160),
  partnership_types: z.array(z.enum(PARTNERSHIP_TYPES)).min(1).max(7),
  country: z.enum(PARTNERSHIP_COUNTRIES).default("US"),
  city: z.string().max(120).optional(),
  website_or_social: z.string().max(300).optional(),
  audience_reach: z.enum(PARTNERSHIP_AUDIENCE_REACHES).default("not-sure"),
  timeline: z.string().max(160).optional(),
  message: z.string().max(2000).optional(),
  // Optional newsletter opt-in. It is never stored with the inquiry.
  marketing_consent: z.boolean().default(false),
  // Honeypot: real visitors never see this field, so any value means a bot.
  company_website: z.string().max(200).optional(),
  attribution: LandingAttributionSchema.optional(),
})

export type StorePartnershipInquiryType = z.infer<typeof StorePartnershipInquiry>
