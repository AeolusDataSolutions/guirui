import { z } from "@medusajs/framework/zod"
import { AmbassadorCode } from "../../../../modules/ambassador/utils/validators"

const optionalEmail = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().toLowerCase().email().max(254).optional()
)

export const StoreCompleteAmbassadorInvite = z.object({
  code: AmbassadorCode,
  payout_email: optionalEmail,
  shipping_address: z.object({
    first_name: z.string().trim().min(1, "First name is required").max(120),
    last_name: z.string().trim().min(1, "Last name is required").max(120),
    address_1: z.string().trim().min(1, "Street address is required").max(200),
    address_2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(1, "City is required").max(120),
    province: z.string().trim().min(1, "State or province is required").max(120),
    postal_code: z.string().trim().min(1, "Postal code is required").max(32),
    country_code: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => v === "us" || v === "ca", {
        message: "Country must be US or CA",
      }),
  }),
  terms_accepted: z.literal(true, {
    message: "Please accept the pilot terms to continue",
  }),
})

export type StoreCompleteAmbassadorInviteType = z.infer<typeof StoreCompleteAmbassadorInvite>
