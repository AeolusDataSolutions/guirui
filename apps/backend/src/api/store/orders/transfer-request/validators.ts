import { z } from "@medusajs/framework/zod"
import { parseOrderCode } from "../../../../modules/order-code/utils/code"

export const StoreRequestOrderTransferByNumber = z
  .object({
    order_code: z.string().transform((value, ctx) => {
      const parsed = parseOrderCode(value)
      if (parsed === null) {
        ctx.addIssue({ code: "custom", message: "Enter the order number, for example GR-7K3M9Q." })
        return z.NEVER
      }
      return parsed
    }),
  })
  // The account email decides the match; a client-supplied email is refused.
  .strict()

export type StoreRequestOrderTransferByNumberType = z.infer<
  typeof StoreRequestOrderTransferByNumber
>
