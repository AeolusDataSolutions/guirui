const CHANNEL_RULE = "sales_channel_id"
const THRESHOLD_RULE = "item_total"

type Price = {
  currency_code?: string | null
  amount?: unknown
  price_rules?:
    | ({ attribute?: string | null; value?: string | null } | null)[]
    | null
}

export type ShippingOptionPrices = {
  id: string
  price_set?: { id: string; prices?: (Price | null)[] | null } | null
}

const isFreeBy = (attribute: string) => (price: Price | null) =>
  Number(price?.amount) === 0 &&
  Boolean(price?.price_rules?.some((rule) => rule?.attribute === attribute))

/**
 * Plans the zero prices that make standard shipping free for a sales channel.
 * Standard shipping is the option that is already free over an order total, so
 * express and return options are left alone.
 */
export function planFreeShipping(
  options: readonly ShippingOptionPrices[],
  channelId: string,
) {
  return options.flatMap(({ price_set }) => {
    const prices = price_set?.prices ?? []
    if (!price_set || !prices.some(isFreeBy(THRESHOLD_RULE))) {
      return []
    }
    const currencies = new Set(
      prices.flatMap((price) => (price?.currency_code ? [price.currency_code] : [])),
    )
    const done = new Set(
      prices
        .filter(isFreeBy(CHANNEL_RULE))
        .filter((price) =>
          price?.price_rules?.some((rule) => rule?.value === channelId),
        )
        .map((price) => price?.currency_code),
    )
    const missing = [...currencies].filter((currency) => !done.has(currency))

    return missing.length
      ? [
          {
            priceSetId: price_set.id,
            prices: missing.map((currency_code) => ({
              currency_code,
              amount: 0,
              rules: { [CHANNEL_RULE]: channelId },
            })),
          },
        ]
      : []
  })
}
