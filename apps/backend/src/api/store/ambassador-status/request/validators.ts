import { z } from "@medusajs/framework/zod"

export const StoreRequestAmbassadorStatus = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  company_website: z.string().max(200).optional(),
})

export type StoreRequestAmbassadorStatusType = z.infer<
  typeof StoreRequestAmbassadorStatus
>
