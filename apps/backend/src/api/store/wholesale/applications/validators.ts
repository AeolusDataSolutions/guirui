import { z } from "@medusajs/framework/zod"
import {
  RESALE_CERTIFICATE_MAX_BYTES,
  RESALE_CERTIFICATE_MAX_FILENAME_LENGTH,
  RESALE_CERTIFICATE_MIME_TYPES,
} from "../../../../utils/resale-certificate-input"
import { BUSINESS_TYPES, INQUIRY_TYPES } from "../../../../utils/wholesale"
import { LandingAttributionSchema } from "../../../../utils/attribution"

/** Base64 length of the largest allowed certificate, including padding. */
const MAX_CERTIFICATE_BASE64_LENGTH =
  Math.ceil(RESALE_CERTIFICATE_MAX_BYTES / 3) * 4

const text = (max: number) => z.string().trim().min(1).max(max)
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : undefined))

export const StoreWholesaleApplication = z
  .object({
    customer: z
      .object({
        email: z.string().trim().email().max(254),
        first_name: text(100),
        last_name: optionalText(100),
        phone: optionalText(40),
      })
      .strict(),
    company: z
      .object({
        name: optionalText(200),
        business_type: z.enum(BUSINESS_TYPES).nullable().optional(),
        inquiry_types: z
          .array(z.enum(INQUIRY_TYPES))
          .max(INQUIRY_TYPES.length)
          .nullable()
          .optional()
          .transform((value) =>
            value && value.length ? Array.from(new Set(value)) : undefined,
          ),
        country: z.enum(["us", "ca"]).optional().default("us"),
        address: optionalText(200),
        city: optionalText(100),
        state: optionalText(100),
        zip: optionalText(20),
        phone: optionalText(40),
        website_or_social: optionalText(300),
        expected_monthly_volume: optionalText(200),
        us_ein: optionalText(20),
        ca_gst_hst_number: optionalText(30),
      })
      .strict(),
    resale_certificate: z
      .object({
        filename: z.string().min(1).max(RESALE_CERTIFICATE_MAX_FILENAME_LENGTH),
        mime_type: z.enum(RESALE_CERTIFICATE_MIME_TYPES),
        content_base64: z.string().min(1).max(MAX_CERTIFICATE_BASE64_LENGTH),
      })
      .strict()
      .optional(),
    attribution: LandingAttributionSchema.optional(),
    // A pre-approval token. An unusable one must not fail the application.
    invite: z.string().max(2000).optional().catch(undefined),
    // A café outreach offer token. An unusable one must not fail the application.
    offer: z.string().max(64).optional().catch(undefined),
  })
  .strict()

export type StoreWholesaleApplicationType = z.infer<
  typeof StoreWholesaleApplication
>
