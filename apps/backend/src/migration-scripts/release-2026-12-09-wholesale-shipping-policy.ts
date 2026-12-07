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
  wholesalePrices,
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
 * Release 2026-12-09 (and carrier update 2026-12-12):
 * Hides retail shipping options from wholesale carts, keeps `Free Shipping` for
 * first paid orders and standing orders, and provisions regional wholesale
 * carrier options (`USPS Ground Advantage` $13.65 USD, `Canada Post Standard
 * Parcel` $15.95 CAD) with tiered wholesale pricing.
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
      "id", "name", "service_zone_id", "shipping_profile_id", "provider_id", "type.code",
      "rules.id", "rules.attribute", "rules.operator", "rules.value",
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
    for (const adj of plan.priceAdjustments) {
      if (adj.remove.length) {
        await pricing.removePrices(adj.remove)
      }
      if (adj.add.length) {
        await pricing.addPrices({ priceSetId: adj.priceSetId, prices: adj.add })
      }
    }
    if (plan.removeRuleIds.length) {
      await fulfillment.deleteShippingOptionRules(plan.removeRuleIds)
    }
    if (plan.addRules.length) {
      await fulfillment.createShippingOptionRules(plan.addRules)
    }
    const toCreate = [
      ...(plan.createFree ? [plan.createFree] : []),
      ...plan.createCarrierOptions.map(({ currency: _currency, ...opt }) => opt),
    ]
    if (toCreate.length) {
      await createShippingOptionsWorkflow(container).run({ input: toCreate })
    }

    if (plan.createCarrierOptions.length) {
      const { data: refreshed } = await query.graph({
        entity: "shipping_option",
        fields: ["id", "service_zone_id", "type.code", "prices.price_set_id"],
      })
      for (const carrier of plan.createCarrierOptions) {
        const created = (refreshed as unknown as PricedOption[]).find(
          (opt) =>
            opt.service_zone_id === carrier.service_zone_id &&
            opt.type?.code === carrier.type.code,
        )
        const priceSetId = created?.prices?.[0]?.price_set_id
        if (priceSetId) {
          await pricing.addPrices({
            priceSetId,
            prices: wholesalePrices(carrier.currency, channel.id),
          })
        }
      }
    }

    logger.info(
      `Wholesale shipping policy: ${plan.priceAdjustments.length} price sets updated, ` +
        `${plan.removeRuleIds.length} rules removed, ${plan.addRules.length} rules added, ` +
        `free option ${plan.createFree ? "created" : "already there"}, ` +
        `${plan.createCarrierOptions.length} carrier options created.`,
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
