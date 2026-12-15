import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ORDER_CODE_MODULE } from "../../../modules/order-code"
import type OrderCodeModuleService from "../../../modules/order-code/service"

/**
 * Lists recent orders paired with their public customer order codes (GR-XXXXXX)
 * so staff can scan and match them directly on the Admin Orders list page.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const limitRaw = Number(req.query?.limit ?? 20)
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 50) : 20

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email", "created_at"],
    pagination: { take: limit, skip: 0, order: { created_at: "DESC" } },
  })

  const orderIds = orders.map((o: { id: string }) => o.id)
  const codeByOrderId = new Map<string, string>()

  if (orderIds.length > 0) {
    const service: OrderCodeModuleService = req.scope.resolve(ORDER_CODE_MODULE)
    const rows = await service.listOrderCodes({ order_id: orderIds })
    for (const row of rows) {
      if (row.order_id && row.code) {
        codeByOrderId.set(row.order_id, row.code)
      }
    }
  }

  res.json({
    order_codes: orders.map((o) => ({
      order_id: o.id,
      display_id: o.display_id != null ? Number(o.display_id) : null,
      order_code: codeByOrderId.get(o.id) ?? null,
      email: o.email ?? null,
      created_at: o.created_at ?? null,
    })),
  })
}
