import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { ORDER_CODE_MODULE } from "../../../../modules/order-code"
import type OrderCodeModuleService from "../../../../modules/order-code/service"
import { parseOrderCode } from "../../../../modules/order-code/utils/code"

/**
 * Staff lookup: the public order code a customer quotes (any case, with or
 * without the GR- prefix) to the order it belongs to.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const code = parseOrderCode(req.params.code)
  if (!code) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "That is not an order code like GR-7K3M9Q.")
  }

  const service: OrderCodeModuleService = req.scope.resolve(ORDER_CODE_MODULE)
  const [row] = await service.listOrderCodes({ code })
  if (!row) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `No order has the code ${code}.`)
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ["id", "display_id"],
    filters: { id: row.order_id },
  })
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `No order has the code ${code}.`)
  }

  res.json({ order_code: code, order_id: order.id, display_id: order.display_id })
}
