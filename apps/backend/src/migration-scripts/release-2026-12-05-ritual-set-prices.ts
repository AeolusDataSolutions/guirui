import type { MedusaContainer } from "@medusajs/framework/types"
import { RITUAL_SET_PRICES, RITUAL_SET_SKU } from "../scripts/retail-catalog-v3"
import { syncVariantBasePrices } from "../scripts/variant-prices"

export default async function updateRitualSetPrices({ container }: { container: MedusaContainer }) {
  await syncVariantBasePrices(container, new Map([[RITUAL_SET_SKU, RITUAL_SET_PRICES]]))
}
