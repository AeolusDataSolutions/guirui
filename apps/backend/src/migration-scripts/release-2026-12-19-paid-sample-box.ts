import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createPriceListPricesWorkflow,
  updatePriceListPricesWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  SAMPLE_BOX,
  SAMPLE_BOX_HANDLE,
  SAMPLE_BOX_PRICES,
  SAMPLE_BOX_SKU,
} from "../scripts/wholesale-sample-box"
import { priceListTargetsGroup, WHOLESALE_PRICE_LIST_TITLE } from "../scripts/wholesale-setup"
import { WHOLESALE_GROUP_HANDLE } from "../utils/wholesale"
import { SAMPLE_KIND } from "../utils/wholesale-samples"

const CURRENCIES = ["usd", "cad"] as const

/**
 * Release 2026-12-19: make the wholesale sample box a normal priced product
 * at US$59 / C$83 instead of a free one-per-business product. Free sample boxes
 * are granted only via one-time coupons generated for selected stores. Safe to
 * run again.
 */
export default async function releasePaidSampleBox({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: groups }, { data: priceLists }, { data: [product] }] = await Promise.all([
    query.graph({ entity: "customer_group", fields: ["id", "metadata"] }),
    query.graph({
      entity: "price_list",
      fields: ["id", "price_list_rules.attribute", "price_list_rules.value"],
      filters: { title: WHOLESALE_PRICE_LIST_TITLE },
    }),
    query.graph({
      entity: "product",
      fields: ["id", "title", "description", "metadata", "variants.id", "variants.sku", "variants.price_set.id"],
      filters: { handle: SAMPLE_BOX_HANDLE },
    }),
  ])

  const group = groups.find(({ metadata }) => metadata?.handle === WHOLESALE_GROUP_HANDLE)
  const priceList = group && priceLists.find((list) => priceListTargetsGroup(list, group.id))
  const variant = product?.variants?.find((v) => v?.sku === SAMPLE_BOX_SKU)
  const priceSetId = variant?.price_set?.id

  if (!product || !variant || !priceSetId || !priceList) {
    logger.warn(
      `Paid sample box: missing product (${SAMPLE_BOX_HANDLE}), variant (${SAMPLE_BOX_SKU}), price set, or wholesale price list; nothing to do.`,
    )
    return
  }

  const productUpdate: {
    id: string
    title?: string
    description?: string
    metadata?: Record<string, unknown>
  } = { id: product.id }

  let productChanged = false
  if (product.title === "Free sample box") {
    productUpdate.title = SAMPLE_BOX.title
    productChanged = true
  }
  if (product.description?.includes("One free box per business.")) {
    productUpdate.description = SAMPLE_BOX.description
    productChanged = true
  }
  if (product.metadata?.kind === SAMPLE_KIND) {
    productUpdate.metadata = { ...product.metadata, kind: null }
    productChanged = true
  }

  if (productChanged) {
    await updateProductsWorkflow(container).run({
      input: { products: [productUpdate] },
    })
  }

  const pricing = container.resolve(Modules.PRICING)
  const allPrices = await pricing.listPrices(
    { price_set_id: [priceSetId] },
    { relations: ["price_list", "price_rules"], take: null },
  )

  const basePrices = allPrices.filter(
    ({ price_list, min_quantity, max_quantity, price_rules }) =>
      !price_list?.id &&
      min_quantity == null &&
      max_quantity == null &&
      !(price_rules?.length),
  )

  let baseChanged = false
  const nextBasePrices = CURRENCIES.map((currency) => {
    const existing = basePrices.find(
      (price) => price.currency_code?.toLowerCase() === currency,
    )
    const target = SAMPLE_BOX_PRICES.base[currency]
    if (!existing || Number(existing.amount) !== target) {
      baseChanged = true
    }
    return existing
      ? { id: existing.id, currency_code: currency, amount: target }
      : { currency_code: currency, amount: target }
  })

  if (baseChanged) {
    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: [{
          id: variant.id,
          prices: nextBasePrices,
        }],
      },
    })
  }

  const listPrices = allPrices.filter(
    ({ price_list, min_quantity, max_quantity, price_rules }) =>
      price_list?.id === priceList.id &&
      min_quantity == null &&
      max_quantity == null &&
      !(price_rules?.length),
  )

  const toCreate: { variant_id: string; currency_code: string; amount: number }[] = []
  const toUpdate: { id: string; variant_id: string; currency_code: string; amount: number }[] = []

  for (const currency of CURRENCIES) {
    const target = SAMPLE_BOX_PRICES.wholesale[currency]
    const existing = listPrices.find(
      (price) => price.currency_code?.toLowerCase() === currency,
    )
    if (!existing) {
      toCreate.push({ variant_id: variant.id, currency_code: currency, amount: target })
    } else if (Number(existing.amount) !== target) {
      toUpdate.push({ id: existing.id, variant_id: variant.id, currency_code: currency, amount: target })
    }
  }

  if (toCreate.length > 0) {
    await createPriceListPricesWorkflow(container).run({
      input: { data: [{ id: priceList.id, prices: toCreate }] },
    })
  }
  if (toUpdate.length > 0) {
    await updatePriceListPricesWorkflow(container).run({
      input: { data: [{ id: priceList.id, prices: toUpdate }] },
    })
  }

  logger.info(
    `Paid sample box: product ${productChanged ? "updated" : "unchanged"}, ` +
      `base prices ${baseChanged ? "updated" : "unchanged"}, ` +
      `wholesale list prices created=${toCreate.length} updated=${toUpdate.length}.`,
  )
}
