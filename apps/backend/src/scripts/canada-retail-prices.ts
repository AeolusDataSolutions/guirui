import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import type { ExistingPrice } from "./variant-prices"

export type CadReprice = { from: number; to: number }

/** Owner-approved 2026-12-10: Canadian retail prices come down; USD is unchanged. */
export const CANADA_RETAIL_REPRICES: ReadonlyMap<string, CadReprice> = new Map([
  ["GR-CM-T30", { from: 52, to: 45 }],
  ["GR-CM-R30", { from: 39, to: 35 }],
  ["GR-SET-RP", { from: 109, to: 99 }],
])

type PlannedPrice = {
  id: string
  currency_code: string
  amount: number
  min_quantity?: number
  max_quantity?: number
}

const isUnrestrictedBase = (price: ExistingPrice) =>
  !price.price_list?.id &&
  price.min_quantity == null &&
  price.max_quantity == null &&
  !price.price_rules?.length

/**
 * Prices to send so the variant's unrestricted CAD base price moves from `from`
 * to `to`, or null when it is not at `from` (already moved, or set by an admin).
 * Every other price is passed back by ID unchanged; price-list prices are omitted
 * because the variant workflow does not replace them.
 */
export function planCadReprice(current: ExistingPrice[], { from, to }: CadReprice): PlannedPrice[] | null {
  const isTarget = (price: ExistingPrice) =>
    isUnrestrictedBase(price) && price.currency_code === "cad" && Number(price.amount) === from
  if (!current.some(isTarget)) return null

  return current
    .filter((price) => !price.price_list?.id)
    .map((price) => ({
      id: price.id,
      currency_code: price.currency_code,
      amount: isTarget(price) ? to : Number(price.amount),
      min_quantity: price.min_quantity == null ? undefined : Number(price.min_quantity),
      max_quantity: price.max_quantity == null ? undefined : Number(price.max_quantity),
    }))
}

/**
 * Lower the CAD price of each SKU, only where it is still at the old price.
 * Returns a label for each variant changed; rerunning changes nothing.
 */
export async function repriceCanadaRetail(
  container: MedusaContainer,
  repricesBySku: ReadonlyMap<string, CadReprice> = CANADA_RETAIL_REPRICES,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "price_set.id"],
    filters: { sku: [...repricesBySku.keys()] },
  })
  const withoutPrices = variants.filter((variant) => !variant.price_set?.id)
  if (withoutPrices.length > 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `The price set for ${withoutPrices.map(({ sku }) => sku).join(", ")} is missing.`,
    )
  }
  if (variants.length === 0) return []

  const currentPrices = await container.resolve(Modules.PRICING).listPrices(
    { price_set_id: variants.map((variant) => variant.price_set!.id) },
    { relations: ["price_list", "price_rules"], take: null },
  )
  const updates = variants.flatMap((variant) => {
    const change = repricesBySku.get(variant.sku!)!
    const prices = planCadReprice(
      currentPrices.filter((price) => price.price_set_id === variant.price_set!.id) as ExistingPrice[],
      change,
    )
    return prices ? [{ id: variant.id, label: `${variant.sku} C$${change.from} to C$${change.to}`, prices }] : []
  })

  if (updates.length > 0) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: updates.map(({ id, prices }) => ({ id, prices })) },
    })
  }
  return updates.map(({ label }) => label)
}
