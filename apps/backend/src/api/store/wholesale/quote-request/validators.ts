import { z } from "@medusajs/framework/zod"

export const QUOTE_ORDER_TYPES = ["one_time", "recurring"] as const
export const QUOTE_CADENCES = ["monthly", "bimonthly", "quarterly"] as const
export const QUOTE_TIMELINES = [
  "within_2_weeks",
  "one_to_two_months",
  "planning_ahead",
] as const

export const StoreWholesaleQuoteRequest = z.object({
  product_title: z.string().trim().min(1).max(200),
  variant_sku: z.string().trim().max(100).optional(),
  quantity: z.coerce.number().int().min(1).max(10_000),
  order_type: z.enum(QUOTE_ORDER_TYPES),
  cadence: z.enum(QUOTE_CADENCES).optional(),
  timeline: z.enum(QUOTE_TIMELINES),
  currency_code: z.string().trim().max(10).optional(),
  notes: z.string().trim().max(2000).optional(),
})

export type StoreWholesaleQuoteRequestType = z.infer<
  typeof StoreWholesaleQuoteRequest
>
