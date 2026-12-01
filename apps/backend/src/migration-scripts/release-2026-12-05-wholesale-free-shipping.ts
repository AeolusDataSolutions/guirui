import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { planFreeShipping } from "../scripts/wholesale-free-shipping"
import { isWholesaleChannel } from "../utils/wholesale"

// `prices` is a link to the pricing module that the generated types leave out.
type PricedOption = {
  id: string
  prices?: { price_set_id: string; currency_code: string; amount: unknown }[]
}

/**
 * Release 2026-12-05: standard shipping is free on every wholesale order (owner,
 * 2026-11-27). Until now it was free only above the retail order total, which
 * every 1 kg bag clears and a free sample doesn't.
 */
export default async function releaseWholesaleFreeShipping({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pricing = container.resolve(Modules.PRICING)

  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
  })
  const channel = channels.find(isWholesaleChannel)
  if (!channel) {
    logger.warn("Wholesale free shipping: no wholesale channel, nothing to do.")
    return
  }

  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id", "prices.id", "prices.currency_code", "prices.amount",
      "prices.price_set_id", "prices.price_rules.attribute",
      "prices.price_rules.value",
    ],
  })
  const plan = planFreeShipping(
    (options as unknown as PricedOption[]).map(({ id, prices }) => ({
      id,
      price_set: prices?.[0] ? { id: prices[0].price_set_id, prices } : null,
    })),
    channel.id,
  )

  for (const { priceSetId, prices } of plan) {
    await pricing.addPrices({ priceSetId, prices })
  }
  logger.info(`Wholesale free shipping: updated ${plan.length} shipping options.`)
}
