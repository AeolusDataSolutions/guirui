import { z } from "@medusajs/framework/zod"

export const REVIEW_SORT_ORDERS = ["-created_at", "created_at", "-rating", "rating"] as const

export const StoreListReviewsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  order: z.enum(REVIEW_SORT_ORDERS).default("-created_at"),
})

export type StoreListReviewsQueryType = z.infer<typeof StoreListReviewsQuery>
