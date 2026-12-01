import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { decideCatalogAccess } from "../../../../utils/wholesale-gate"
import { priceBreaksFor } from "../../../../utils/wholesale-price-breaks-query"
import { wholesaleChannelIds } from "../wholesale-channels"
import type { StoreWholesalePriceBreaksQueryType } from "./validators"

/**
 * The signed-in buyer's price at each quantity step. Each amount comes from the
 * pricing module with the buyer's own context, the way the cart prices a line,
 * so the ladder on the page is what the cart charges.
 */
export const GET = async (
  req: AuthenticatedMedusaRequest<unknown, StoreWholesalePriceBreaksQueryType>,
  res: MedusaResponse,
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { region_id, variant_id } =
    req.validatedQuery as StoreWholesalePriceBreaksQueryType

  const channelIds = await wholesaleChannelIds(
    req as unknown as MedusaStoreRequest,
  )
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.company.status"],
    filters: { id: req.auth_context.actor_id },
  })
  const decision = decideCatalogAccess(customer)
  if (!channelIds.length || !decision.allowed || !decision.showPrices) {
    res.status(403).json({
      type: "forbidden",
      message: "Wholesale prices are shown to approved wholesale accounts.",
    })
    return
  }

  const [
    {
      data: [region],
    },
    { data: variants },
  ] = await Promise.all([
    query.graph({
      entity: "region",
      fields: ["id", "currency_code"],
      filters: { id: region_id },
    }),
    query.graph({
      entity: "product_variant",
      fields: ["id", "price_set.id", "product.status", "product.sales_channels.id"],
      filters: { id: variant_id },
    }),
  ])
  if (!region) {
    res.status(404).json({ type: "not_found", message: "Region not found." })
    return
  }

  const listed = variants.flatMap(({ id, price_set, product }) =>
    price_set?.id &&
    product?.status === "published" &&
    product.sales_channels?.some(
      (channel) => channel && channelIds.includes(channel.id),
    )
      ? [id]
      : [],
  )

  const priceBreaks = await priceBreaksFor(req.scope, {
    customerId: customer.id,
    regionId: region_id,
    currencyCode: region.currency_code,
    variantIds: listed,
  })

  res.json({ price_breaks: priceBreaks })
}
