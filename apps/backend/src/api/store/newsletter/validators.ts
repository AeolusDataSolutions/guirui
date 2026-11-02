import { z } from "@medusajs/framework/zod"

export const StoreNewsletterSignup = z.object({
  email: z.string().email(),
  source: z.string().max(80).default("Website"),
  first_name: z.string().max(100).optional(),
  /** Quiz answers and similar context, stored as Klaviyo profile properties. */
  properties: z
    .record(z.string(), z.union([z.string().max(200), z.number(), z.boolean()]))
    .optional(),
})

export type StoreNewsletterSignupType = z.infer<typeof StoreNewsletterSignup>
