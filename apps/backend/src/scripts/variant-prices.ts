import type { MedusaContainer, PricingTypes } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import type { CatalogPrices } from "./retail-catalog-v3"

export type ExistingPrice = {
  id: string
  currency_code: string
  amount: unknown
  min_quantity?: unknown
  max_quantity?: unknown
  price_list?: { id?: string } | null
  price_rules?: unknown[] | null
}

type VariantPrice = Partial<PricingTypes.CreateMoneyAmountDTO> & { id?: string }

/**
 * Prices to send so a variant's unrestricted base price matches `desired` in
 * each currency, or null when it already does. The variant workflow replaces
 * non-list prices, so every other existing price (quantity tiers, rule prices)
 * is passed back by ID unchanged. Price-list prices are left alone.
 */
export function planBasePrices(
  current: ExistingPrice[],
  desired: CatalogPrices,
): VariantPrice[] | null {
  const desiredByCurrency = new Map<string, number>(Object.entries(desired))
  const existingCurrencies = new Set<string>()
  let changed = false
  const prices: VariantPrice[] = []
  for (const price of current) {
    if (price.price_list?.id) continue

    const { id, currency_code, amount, min_quantity, max_quantity, price_rules } = price
    const currentAmount = Number(amount)
    const unrestricted = min_quantity == null && max_quantity == null && !price_rules?.length
    const baseCurrency = unrestricted ? currency_code : undefined
    if (baseCurrency) existingCurrencies.add(baseCurrency)
    const nextAmount = (baseCurrency ? desiredByCurrency.get(baseCurrency) : undefined) ?? currentAmount
    if (nextAmount !== currentAmount) changed = true

    prices.push({
      id,
      currency_code,
      amount: nextAmount,
      min_quantity: min_quantity == null ? undefined : Number(min_quantity),
      max_quantity: max_quantity == null ? undefined : Number(max_quantity),
    })
  }

  for (const [currency_code, amount] of desiredByCurrency) {
    if (!existingCurrencies.has(currency_code)) {
      prices.push({ currency_code, amount })
      changed = true
    }
  }

  return changed ? prices : null
}

/**
 * Set the base USD/CAD prices of existing variants by SKU. Variants already at
 * those prices are left untouched, so running it again changes nothing.
 * Returns the SKUs that were repriced.
 */
export async function syncVariantBasePrices(
  container: MedusaContainer,
  pricesBySku: ReadonlyMap<string, CatalogPrices>,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const skus = [...pricesBySku.keys()]
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "price_set.id"],
    filters: { sku: skus },
  })
  const missing = skus.filter((sku) => !variants.some((variant) => variant.sku === sku && variant.price_set?.id))
  if (missing.length > 0) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `The price set for ${missing.join(", ")} is missing.`)
  }

  const currentPrices = await container.resolve(Modules.PRICING).listPrices(
    { price_set_id: variants.map((variant) => variant.price_set!.id) },
    { relations: ["price_list", "price_rules"], take: null },
  )
  const updates = variants.flatMap((variant) => {
    const prices = planBasePrices(
      currentPrices.filter((price) => price.price_set_id === variant.price_set!.id) as ExistingPrice[],
      pricesBySku.get(variant.sku!)!,
    )
    return prices ? [{ id: variant.id, sku: variant.sku!, prices }] : []
  })

  if (updates.length > 0) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: updates.map(({ id, prices }) => ({ id, prices })) },
    })
  }
  return updates.map(({ sku }) => sku)
}
