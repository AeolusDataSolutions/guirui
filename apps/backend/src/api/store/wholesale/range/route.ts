import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { toRange } from "../../../../utils/wholesale-range"
import { isSampleProduct } from "../../../../utils/wholesale-samples"
import { wholesaleChannelIds } from "../wholesale-channels"

/**
 * Public overview of the wholesale range for the portal's home page: name, use,
 * one line and a photo. The full catalog needs a signed-in wholesale account.
 */
export const GET = async (req: MedusaStoreRequest, res: MedusaResponse) => {
  const channelIds = await wholesaleChannelIds(req)
  if (!channelIds.length) {
    res.json({ range: [], has_samples: false })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({
    entity: "product_sales_channel",
    fields: ["product_id"],
    filters: { sales_channel_id: channelIds },
  })
  const productIds = links.map(({ product_id }) => product_id)
  if (!productIds.length) {
    res.json({ range: [], has_samples: false })
    return
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["title", "handle", "subtitle", "description", "thumbnail", "metadata"],
    filters: { id: productIds, status: "published" },
  })

  res.json({
    range: toRange(products),
    has_samples: products.some(isSampleProduct),
  })
}
