import { z } from "@medusajs/framework/zod"

export const StoreUpdatePaymentMethodAll = z.object({
  payment_method_id: z.string().trim().min(1),
  provider_id: z.string().trim().min(1).optional(),
})

export type StoreUpdatePaymentMethodAllBody = z.infer<typeof StoreUpdatePaymentMethodAll>
