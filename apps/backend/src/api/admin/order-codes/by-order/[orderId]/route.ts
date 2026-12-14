import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ORDER_CODE_MODULE } from "../../../../../modules/order-code"
import type OrderCodeModuleService from "../../../../../modules/order-code/service"

/** For an order's admin page: the public code customers see for it (null if none yet). */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const service: OrderCodeModuleService = req.scope.resolve(ORDER_CODE_MODULE)
  const [row] = await service.listOrderCodes({ order_id: req.params.orderId })
  res.json({ order_code: row?.code ?? null })
}
