import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createPriceListPricesWorkflow,
  updatePriceListPricesWorkflow,
} from "@medusajs/medusa/core-flows"
import { WHOLESALE_CATALOG } from "../scripts/wholesale-catalog"
import { planQuantityBreaks } from "../scripts/wholesale-quantity-breaks"
import { priceListTargetsGroup, WHOLESALE_PRICE_LIST_TITLE } from "../scripts/wholesale-setup"
import { WHOLESALE_GROUP_HANDLE } from "../utils/wholesale"

/**
 * Release 2026-12-04: cheaper wholesale prices from 5 and 10 bags of one tea.
 * The new prices are added before the list price is capped at 4 bags, so a
 * failure half-way never leaves a quantity without a wholesale price.
 */
export default async function releaseWholesaleQuantityBreaks({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: groups }, { data: priceLists }, { data: variants }] = await Promise.all([
    query.graph({ entity: "customer_group", fields: ["id", "metadata"] }),
    query.graph({
      entity: "price_list",
      fields: [
        "id", "price_list_rules.attribute", "price_list_rules.value",
        "prices.id", "prices.price_set_id", "prices.currency_code", "prices.amount",
        "prices.min_quantity", "prices.max_quantity", "prices.price_rules.id",
      ],
      filters: { title: WHOLESALE_PRICE_LIST_TITLE },
    }),
    query.graph({
      entity: "product_variant",
      fields: ["id", "sku", "price_set.id"],
      filters: { sku: WHOLESALE_CATALOG.map(({ variants: [{ sku }] }) => sku) },
    }),
  ])
  const group = groups.find(({ metadata }) => metadata?.handle === WHOLESALE_GROUP_HANDLE)
  const priceList = group && priceLists.find((list) => priceListTargetsGroup(list, group.id))
  if (!priceList) {
    logger.warn("Wholesale quantity breaks: no price list for approved buyers, nothing to do.")
    return
  }

  const variantsBySku = new Map(
    variants.flatMap(({ id, sku, price_set }) =>
      sku && price_set?.id ? [[sku, { id, priceSetId: price_set.id }] as const] : [],
    ),
  )
  const { create, update, skipped } = planQuantityBreaks(variantsBySku, priceList.prices ?? [])

  if (create.length > 0) {
    await createPriceListPricesWorkflow(container).run({
      input: { data: [{ id: priceList.id, prices: create }] },
    })
    await updatePriceListPricesWorkflow(container).run({
      input: { data: [{ id: priceList.id, prices: update }] },
    })
  }
  if (skipped.length > 0) {
    logger.warn(`Wholesale quantity breaks: left alone ${skipped.join(", ")}.`)
  }
  logger.info(`Wholesale quantity breaks: added ${create.length} prices.`)
}
