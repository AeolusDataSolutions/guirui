import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createShippingOptionsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { SAMPLE_BOX_HANDLE } from "../scripts/wholesale-sample-box"
import {
  planSampleDescription,
  planWholesaleShipping,
  type ShippingOptionFacts,
} from "../scripts/wholesale-shipping-policy"
import { isWholesaleChannel } from "../utils/wholesale"

// `prices` is a link to the pricing module that the generated types leave out.
type PricedOption = Omit<ShippingOptionFacts, "price_set"> & {
  prices?: {
    id: string
    price_set_id: string
    currency_code: string
    amount: unknown
    price_rules?: { attribute: string; operator: string; value: string }[]
  }[]
}

/**
 * Release 2026-12-09: wholesale standard shipping is no longer free on every
 * order (owner, 2026-12-02). Replaces the channel-wide free price of release
 * 2026-12-05 with tiered prices, makes a company's first order and standing
 * order runs ship through a separate free option, and drops the free shipping
 * promise from the sample box description. Safe to run whether or not
 * 2026-12-05 ran, and again.
 */
export default async function releaseWholesaleShippingPolicy({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pricing = container.resolve(Modules.PRICING)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
  })
  const channel = channels.find(isWholesaleChannel)
  if (!channel) {
    logger.warn("Wholesale shipping policy: no wholesale channel, nothing to do.")
    return
  }

  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id", "service_zone_id", "shipping_profile_id", "provider_id", "type.code",
      "rules.attribute", "rules.operator", "rules.value",
      "prices.id", "prices.currency_code", "prices.amount", "prices.price_set_id",
      "prices.price_rules.attribute", "prices.price_rules.operator", "prices.price_rules.value",
    ],
  })
  const plan = planWholesaleShipping(
    (options as unknown as PricedOption[]).map(({ prices, ...option }) => ({
      ...option,
      price_set: prices?.[0] ? { id: prices[0].price_set_id, prices } : null,
    })),
    channel.id,
  )

  if (plan) {
    if (plan.remove.length) {
      await pricing.removePrices(plan.remove)
    }
    if (plan.add.length) {
      await pricing.addPrices({ priceSetId: plan.priceSetId, prices: plan.add })
    }
    if (plan.addRules.length) {
      await fulfillment.createShippingOptionRules(plan.addRules)
    }
    if (plan.createFree) {
      await createShippingOptionsWorkflow(container).run({ input: [plan.createFree] })
    }
    logger.info(
      `Wholesale shipping policy: ${plan.remove.length} prices removed, ${plan.add.length} added, ` +
        `${plan.addRules.length} rules added, free option ${plan.createFree ? "created" : "already there"}.`,
    )
  } else {
    logger.info("Wholesale shipping policy: shipping is already set up, nothing to do.")
  }

  const {
    data: [box],
  } = await query.graph({
    entity: "product",
    fields: ["id", "description"],
    filters: { handle: SAMPLE_BOX_HANDLE },
  })
  const description = planSampleDescription(box?.description)
  if (box && description) {
    await updateProductsWorkflow(container).run({
      input: { selector: { id: box.id }, update: { description } },
    })
    logger.info("Wholesale shipping policy: updated the sample box description.")
  }
}
