import { z } from "@medusajs/framework/zod"

export const StoreClaimOrder = z.object({
  order_id: z.string().min(1).max(64),
  cart_id: z.string().min(1).max(64),
})

export type StoreClaimOrderType = z.infer<typeof StoreClaimOrder>
