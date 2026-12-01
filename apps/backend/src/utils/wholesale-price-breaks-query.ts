import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  breakQuantities,
  toPriceBreaks,
  type PriceBreak,
} from "./wholesale-price-breaks"

// Far more prices than one variant has in a currency.
const MAX_PRICES = 100

export type PriceBreaksInput = {
  customerId: string
  regionId: string
  currencyCode: string
  variantIds: readonly string[]
}

/**
 * A buyer's price at each quantity step, for each variant. Each amount comes
 * from the pricing module with the buyer's own context, the way the cart prices
 * a line, so the ladder shown is what the cart charges. A variant without a
 * price set is left out; one with no wholesale price gets an empty ladder.
 * The caller decides which variants the buyer may see.
 */
export async function priceBreaksFor(
  container: MedusaContainer,
  { customerId, regionId, currencyCode, variantIds }: PriceBreaksInput,
): Promise<Record<string, PriceBreak[]>> {
  if (!variantIds.length) {
    return {}
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pricing = container.resolve(Modules.PRICING)

  const [
    {
      data: [customer],
    },
    { data: variants },
  ] = await Promise.all([
    query.graph({
      entity: "customer",
      fields: ["id", "groups.id"],
      filters: { id: customerId },
    }),
    query.graph({
      entity: "product_variant",
      fields: ["id", "price_set.id"],
      filters: { id: [...variantIds] },
    }),
  ])

  const context = {
    region_id: regionId,
    currency_code: currencyCode,
    customer_id: customerId,
    customer: {
      id: customerId,
      groups: (customer?.groups ?? []).flatMap((group) =>
        group ? [{ id: group.id }] : [],
      ),
    },
  }

  const entries = await Promise.all(
    variants.flatMap(({ id, price_set }) =>
      price_set?.id ? [{ id, priceSetId: price_set.id }] : [],
    ).map(async ({ id, priceSetId }): Promise<[string, PriceBreak[]]> => {
      const prices = await pricing.listPrices(
        { price_set_id: [priceSetId], currency_code: [currencyCode] },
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

  return Object.fromEntries(entries)
}
