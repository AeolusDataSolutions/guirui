import { z } from "@medusajs/framework/zod"

export const AdminListReviewsQuery = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  product_id: z.string().min(1).max(64).optional(),
  order_id: z.string().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})

export type AdminListReviewsQueryType = z.infer<typeof AdminListReviewsQuery>

export const AdminReviewAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({
    action: z.literal("reject"),
    reject_reason: z.string().trim().min(1).max(500),
  }),
  z.object({
    action: z.literal("reply"),
    reply_body: z.string().trim().min(1).max(2000),
  }),
])

export type AdminReviewActionType = z.infer<typeof AdminReviewAction>
