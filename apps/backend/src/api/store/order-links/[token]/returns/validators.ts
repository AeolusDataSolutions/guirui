import { z } from "@medusajs/framework/zod"

/**
 * Body for POST /store/order-links/:token/returns. Strict on purpose: staff-only
 * fields (receive_now, location_id, return_shipping.price) are rejected rather
 * than silently dropped, and the reason and shipping option are set server-side.
 */
export const StoreOrderLinkReturn = z
  .object({
    items: z
      .array(
        z
          .object({
            id: z.string().min(1).max(64),
            quantity: z.number().int().min(1).max(10000),
          })
          .strict()
      )
      .min(1)
      .max(50),
    note: z.string().trim().max(500).optional(),
  })
  .strict()

export type StoreOrderLinkReturnType = z.infer<typeof StoreOrderLinkReturn>
