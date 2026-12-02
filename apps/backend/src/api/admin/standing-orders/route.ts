import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listAdminStandingOrders } from "./query-config"
import type { AdminListStandingOrdersParamsType } from "./validators"

/** Standing orders, filtered by status, business or a search on the business name or buyer's email. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const { limit, offset, status, company_id, q } = req.validatedQuery as unknown as AdminListStandingOrdersParamsType
  const { standing_orders, count } = await listAdminStandingOrders(req.scope, {
    limit: Number(limit),
    offset: Number(offset),
    status,
    company_id,
    q,
  })
  res.json({ standing_orders, count, limit: Number(limit), offset: Number(offset) })
}
