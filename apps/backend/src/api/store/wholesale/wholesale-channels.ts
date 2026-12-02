import type { MedusaStoreRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isWholesaleChannel } from "../../../utils/wholesale"

/** Wholesale sales channels that the request's publishable key can reach. */
export const wholesaleChannelIds = async (
  req: MedusaStoreRequest,
): Promise<string[]> => {
  const ids = req.publishable_key_context?.sales_channel_ids ?? []
  if (!ids.length) {
    return []
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
    filters: { id: ids },
  })
  return data.filter(isWholesaleChannel).map(({ id }) => id)
}
