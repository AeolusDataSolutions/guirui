import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { toAdminOrderSubscriptions, type LinkedSubscription } from "./shape"

const SUBSCRIPTION_FIELDS = [
  "id",
  "reference",
  "status",
  "frequency_interval",
  "frequency_value",
  "next_renewal_at",
  "created_at",
  "product_snapshot",
]

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({
    entity: "subscription_order",
    fields: ["subscription_id", "order_id"],
    filters: { order_id: req.params.id },
  })
  const ids = Array.from(
    new Set(
      (links as { subscription_id?: string }[])
        .map((link) => link.subscription_id)
        .filter((id): id is string => Boolean(id))
    )
  )
  if (!ids.length) {
    return res.json({ subscriptions: [] })
  }
  const { data } = await query.graph({
    entity: "subscription",
    fields: SUBSCRIPTION_FIELDS,
    filters: { id: ids },
  })
  return res.json({ subscriptions: toAdminOrderSubscriptions(data as unknown as LinkedSubscription[]) })
}
