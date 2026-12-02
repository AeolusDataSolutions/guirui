import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  updatePriceListPricesWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  EMBER_CURRENT_PRICES,
  EMBER_PREVIOUS_PRICES,
  EMBER_SKU,
  planBasePriceReprice,
  planPriceListReprice,
} from "../scripts/ember-reprice"
import { priceListTargetsGroup, WHOLESALE_PRICE_LIST_TITLE } from "../scripts/wholesale-setup"
import { WHOLESALE_GROUP_HANDLE } from "../utils/wholesale"

/**
 * Release 2026-12-08: 07 Ember 1 kg wholesale US$115 / C$160 becomes US$139 /
 * C$195 (list price US$230 / C$320 becomes US$278 / C$390), quantity breaks
 * included. Prices that someone changed by hand are left alone.
 */
export default async function releaseEmberWholesalePrice({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: groups }, { data: priceLists }, { data: [variant] }] = await Promise.all([
    query.graph({ entity: "customer_group", fields: ["id", "metadata"] }),
    query.graph({
      entity: "price_list",
      fields: ["id", "price_list_rules.attribute", "price_list_rules.value"],
      filters: { title: WHOLESALE_PRICE_LIST_TITLE },
    }),
    query.graph({
      entity: "product_variant",
      fields: ["id", "price_set.id"],
      filters: { sku: EMBER_SKU },
    }),
  ])
  const group = groups.find(({ metadata }) => metadata?.handle === WHOLESALE_GROUP_HANDLE)
  const priceList = group && priceLists.find((list) => priceListTargetsGroup(list, group.id))
  const priceSetId = variant?.price_set?.id
  if (!variant || !priceSetId || !priceList) {
    logger.warn(`Ember wholesale price: no ${EMBER_SKU} variant or wholesale price list, nothing to do.`)
    return
  }

  const pricing = container.resolve(Modules.PRICING)
  const allPrices = await pricing.listPrices(
    { price_set_id: [priceSetId] },
    { relations: ["price_list", "price_rules"], take: null },
  )

  const wholesale = planPriceListReprice(
    allPrices.filter(({ price_list }) => price_list?.id === priceList.id),
    EMBER_PREVIOUS_PRICES.wholesale,
    EMBER_CURRENT_PRICES.wholesale,
  )
  if (wholesale.update.length > 0) {
    await updatePriceListPricesWorkflow(container).run({
      input: {
        data: [{
          id: priceList.id,
          prices: wholesale.update.map((row) => ({ ...row, variant_id: variant.id })),
        }],
      },
    })
  }

  const base = planBasePriceReprice(
    allPrices.filter(({ price_list }) => !price_list?.id),
    EMBER_PREVIOUS_PRICES.base,
    EMBER_CURRENT_PRICES.base,
  )
  if (base.changed) {
    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: [{
          id: variant.id,
          prices: base.prices.map(({ min_quantity, max_quantity, ...price }) => ({
            ...price,
            min_quantity: min_quantity ?? undefined,
            max_quantity: max_quantity ?? undefined,
          })),
        }],
      },
    })
  }

  const skipped = [...wholesale.skipped, ...base.skipped.map((entry) => `base ${entry}`)]
  if (skipped.length > 0) {
    logger.warn(`Ember wholesale price: left alone ${skipped.join(", ")}.`)
  }
  logger.info(
    `Ember wholesale price: updated ${wholesale.update.length} list prices, ` +
      `base prices ${base.changed ? "updated" : "unchanged"}.`,
  )
}
