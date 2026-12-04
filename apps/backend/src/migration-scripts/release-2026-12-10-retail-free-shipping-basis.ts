import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  planRetailFreeShipping,
  type RetailOptionFacts,
} from "../scripts/retail-free-shipping"

// `prices` is a link to the pricing module that the generated types leave out.
type PricedOption = Omit<RetailOptionFacts, "price_set"> & {
  prices?: {
    id: string
    price_set_id: string
    currency_code: string
    amount: unknown
    price_rules?: { attribute: string; operator: string; value: string }[]
  }[]
}

/**
 * Release 2026-12-10: retail free standard shipping counts products after
 * discounts and without tax. The old $0 price rule on `item_total` counted tax.
 * Drops that price, hides standard shipping from carts that ship free, and adds
 * a free standard option for them (the cart hook decides which; see
 * workflows/hooks/set-shipping-options-context.ts). Safe to run again.
 */
export default async function releaseRetailFreeShippingBasis({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pricing = container.resolve(Modules.PRICING)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id", "service_zone_id", "shipping_profile_id", "provider_id", "type.code",
      "rules.attribute", "rules.operator", "rules.value",
      "prices.id", "prices.currency_code", "prices.amount", "prices.price_set_id",
      "prices.price_rules.attribute", "prices.price_rules.operator", "prices.price_rules.value",
    ],
  })
  const plans = planRetailFreeShipping(
    (options as unknown as PricedOption[]).map(({ prices, ...option }) => ({
      ...option,
      price_set: prices?.[0] ? { id: prices[0].price_set_id, prices } : null,
    })),
  )

  if (!plans.length) {
    logger.info("Retail free shipping: already set up, nothing to do.")
    return
  }

  // One plan per standard option; each service zone has its own.
  for (const plan of plans) {
    if (plan.removePriceIds.length) {
      await pricing.removePrices(plan.removePriceIds)
    }
    if (plan.addStandardRule) {
      await fulfillment.createShippingOptionRules([plan.addStandardRule])
    }
    if (plan.createFreeOption) {
      await createShippingOptionsWorkflow(container).run({ input: [plan.createFreeOption] })
    }
    logger.info(
      `Retail free shipping (${plan.standardOptionId}): ${plan.removePriceIds.length} prices removed, ` +
        `standard rule ${plan.addStandardRule ? "added" : "already there"}, ` +
        `free option ${plan.createFreeOption ? "created" : "already there"}.`,
    )
  }
}
