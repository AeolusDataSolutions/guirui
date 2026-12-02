import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { z } from "@medusajs/framework/zod"

export const AdminListStandingOrdersParams = createFindParams({ limit: 50, offset: 0 }).merge(
  z.object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    status: z.enum(["active", "paused", "canceled"]).optional(),
    company_id: z.string().optional(),
    q: z.string().trim().max(200).optional(),
  }),
)
export type AdminListStandingOrdersParamsType = z.infer<typeof AdminListStandingOrdersParams>

/** Actions take no body. */
export const AdminStandingOrderAction = z.object({}).strict()
