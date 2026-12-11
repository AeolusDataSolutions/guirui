import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { assignOrderCode } from "../../workflows/order-code/ensure-order-code-workflow"

/**
 * Makes sure the order a request reads has its public code before the handler
 * runs. Checkout (completeCartWorkflow) has no hook to assign it in the same
 * run, and the confirmation page reads the order right after, so the code is
 * assigned here if the order.placed subscriber has not got to it yet.
 * Reads only: an unknown order id creates nothing. A failure is logged, never
 * blocks the read; the response then carries no code and the storefront falls
 * back to the order number.
 */
export const ensureOrderCodeOnRead =
  (getOrderId: (req: MedusaRequest) => string | undefined = (req) => req.params?.id) =>
  async (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    const orderId = getOrderId(req)
    if (!orderId) return next()

    try {
      const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
      const {
        data: [order],
      } = await query.graph({
        entity: "order",
        fields: ["id", "order_code.id"],
        filters: { id: orderId },
      })
      if (order && !(order as { order_code?: { id?: string } | null }).order_code?.id) {
        await assignOrderCode(req.scope, order.id)
      }
    } catch (error) {
      req.scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`[Order code] Could not assign a code on read for ${orderId}: ${(error as Error)?.message ?? error}`)
    }
    next()
  }
