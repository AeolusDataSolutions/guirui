import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { decideCatalogAccess } from "../../../../utils/wholesale-gate"
import {
  breakQuantities,
  toPriceBreaks,
  type PriceBreak,
} from "../../../../utils/wholesale-price-breaks"
import { wholesaleChannelIds } from "../wholesale-channels"
import type { StoreWholesalePriceBreaksQueryType } from "./validators"

// Far more prices than one variant has in a currency.
const MAX_PRICES = 100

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
  const pricing = req.scope.resolve(Modules.PRICING)
  const { region_id, variant_id } =
    req.validatedQuery as StoreWholesalePriceBreaksQueryType

  const channelIds = await wholesaleChannelIds(
    req as unknown as MedusaStoreRequest,
  )
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "groups.id", "employee.company.status"],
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
      ? [{ id, priceSetId: price_set.id }]
      : [],
  )

  const context = {
    region_id,
    currency_code: region.currency_code,
    customer_id: customer.id,
    customer: {
      id: customer.id,
      groups: (customer.groups ?? []).flatMap((group) =>
        group ? [{ id: group.id }] : [],
      ),
    },
  }

  const entries = await Promise.all(
    listed.map(async ({ id, priceSetId }): Promise<[string, PriceBreak[]]> => {
      const prices = await pricing.listPrices(
        { price_set_id: [priceSetId], currency_code: [region.currency_code] },
        { select: ["id", "min_quantity", "max_quantity"], take: MAX_PRICES },
      )
      const quantities = breakQuantities(prices)
      const priced = await Promise.all(
        quantities.map(async (quantity) => {
          const [price] = await pricing.calculatePrices(
            { id: [priceSetId] },
            { context: { ...context, quantity } as never },
          )
          const isWholesale = price?.is_calculated_price_price_list
          return {
            quantity,
            amount: isWholesale ? Number(price.calculated_amount) : null,
          }
        }),
      )
      return [id, toPriceBreaks(priced)]
    }),
  )

  res.json({ price_breaks: Object.fromEntries(entries) })
}
