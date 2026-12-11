import { z } from "@medusajs/framework/zod"
import { parseOrderNumber } from "../../../../workflows/request-order-transfer/order-number"

export const StoreRequestOrderTransferByNumber = z.object({
  order_number: z
    .union([z.string(), z.number()])
    .transform((value, ctx) => {
      const parsed = parseOrderNumber(value)
      if (parsed === null) {
        ctx.addIssue({ code: "custom", message: "Enter the order number, for example 9." })
        return z.NEVER
      }
      return parsed
    }),
  email: z.string().trim().min(1).max(254).email(),
})

export type StoreRequestOrderTransferByNumberType = z.infer<
  typeof StoreRequestOrderTransferByNumber
>
