import type { MedusaContainer, PricingTypes } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { RITUAL_SET_PRICES, RITUAL_SET_SKU } from "../scripts/retail-catalog-v3"

export default async function updateRitualSetPrices({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [variant] } = await query.graph({
    entity: "product_variant",
    fields: ["id", "price_set.id"],
    filters: { sku: RITUAL_SET_SKU },
  })

  if (!variant?.price_set?.id) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `The price set for ${RITUAL_SET_SKU} is missing.`)
  }

  const currentPrices = await container.resolve(Modules.PRICING).listPrices(
    { price_set_id: [variant.price_set.id] },
    { relations: ["price_list", "price_rules"], take: null },
  )
  const desiredPrices = new Map(Object.entries(RITUAL_SET_PRICES))
  const existingCurrencies = new Set<string>()
  let changed = false
  // The variant workflow replaces non-list prices, so include every existing price by ID.
  const prices: Partial<PricingTypes.CreateMoneyAmountDTO>[] = []
  for (const price of currentPrices) {
    if (price.price_list?.id) continue

    const { id, currency_code, amount, min_quantity, max_quantity, price_rules } = price
    const currentAmount = Number(amount)
    const unrestricted = min_quantity == null && max_quantity == null && !price_rules?.length
    const baseCurrency = unrestricted ? currency_code : undefined
    if (baseCurrency) existingCurrencies.add(baseCurrency)
    const nextAmount = (baseCurrency ? desiredPrices.get(baseCurrency) : undefined) ?? currentAmount
    if (nextAmount !== currentAmount) changed = true

    prices.push({
      id,
      currency_code,
      amount: nextAmount,
      min_quantity: min_quantity ?? undefined,
      max_quantity: max_quantity ?? undefined,
    })
  }

  for (const [currency_code, amount] of desiredPrices) {
    if (!existingCurrencies.has(currency_code)) {
      prices.push({ currency_code, amount })
      changed = true
    }
  }

  if (!changed) return

  await updateProductVariantsWorkflow(container).run({
    input: { product_variants: [{ id: variant.id, prices }] },
  })
}
