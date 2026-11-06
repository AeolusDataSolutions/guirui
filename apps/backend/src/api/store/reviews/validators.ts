import { z } from "@medusajs/framework/zod"

export const StoreCreateReview = z
  .object({
    token: z.string().min(1).max(2000).optional(),
    order_id: z.string().min(1).max(64).optional(),
    product_id: z.string().min(1).max(64).optional(),
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().max(120).optional(),
    body: z.string().trim().max(4000).optional(),
    display_name: z.string().trim().min(1).max(60),
    private_feedback: z.string().trim().max(2000).optional(),
    publish_consent: z.literal(true),
  })
  .refine((value) => Boolean(value.token) || Boolean(value.order_id && value.product_id), {
    message: "Provide a review token, or an order_id and product_id when signed in",
  })

export type StoreCreateReviewType = z.infer<typeof StoreCreateReview>
