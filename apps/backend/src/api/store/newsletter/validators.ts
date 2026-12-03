import { z } from "@medusajs/framework/zod"

export const StoreNewsletterSignup = z.object({
  email: z.string().trim().max(254).email(),
})

export type StoreNewsletterSignupType = z.infer<typeof StoreNewsletterSignup>
