import { z } from "@medusajs/framework/zod"

export const AdminListOrderHelpQuery = z.object({
  order_id: z.string().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})

export type AdminListOrderHelpQueryType = z.infer<typeof AdminListOrderHelpQuery>
