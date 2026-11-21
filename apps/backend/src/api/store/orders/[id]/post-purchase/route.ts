import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { toPostPurchaseView } from "../../../../../utils/post-purchase-view"

/**
 * Flight credit code and tracking for the confirmation and account pages.
 * Medusa's store order route strips metadata and label details, so this route
 * reads them server-side. The order id is the same access secret the
 * confirmation page already relies on. The response carries no contact,
 * address or payment data.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "metadata",
      "items.variant_sku",
      "fulfillments.id",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ],
    filters: { id: req.params.id },
  })

  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  }

  res.json(toPostPurchaseView(order))
}
