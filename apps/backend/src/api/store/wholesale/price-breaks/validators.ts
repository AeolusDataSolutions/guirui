import { z } from "@medusajs/framework/zod"

const MAX_VARIANTS = 50

export const StoreWholesalePriceBreaksQuery = z.object({
  region_id: z.string().min(1),
  variant_id: z.preprocess(
    (value) => (typeof value === "string" ? value.split(",") : value),
    z.array(z.string().min(1)).min(1).max(MAX_VARIANTS),
  ),
})

export type StoreWholesalePriceBreaksQueryType = z.infer<
  typeof StoreWholesalePriceBreaksQuery
>
