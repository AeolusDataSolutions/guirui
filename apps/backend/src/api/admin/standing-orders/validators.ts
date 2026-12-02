import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { z } from "@medusajs/framework/zod"

export const AdminListStandingOrdersParams = createFindParams({ limit: 50, offset: 0 }).merge(
  z.object({
    status: z.enum(["active", "paused", "canceled"]).optional(),
    company_id: z.string().optional(),
    q: z.string().trim().max(200).optional(),
  }),
)
export type AdminListStandingOrdersParamsType = z.infer<typeof AdminListStandingOrdersParams>

/** Actions take no body. */
export const AdminStandingOrderAction = z.object({}).strict()
