import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { buyerOf } from "./middlewares"
import { listStoreStandingOrders } from "./query-config"

/** The signed-in buyer's standing orders for their current business. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const { customerId, companyId } = await buyerOf(req)
  const standingOrders = companyId
    ? await listStoreStandingOrders(req.scope, { customerId, companyId })
    : []
  res.json({ standing_orders: standingOrders, count: standingOrders.length })
}
