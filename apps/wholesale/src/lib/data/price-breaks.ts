import "server-only"

import { sdk } from "@/lib/config"
import { getAuthHeaders } from "@/lib/data/cookies"
import { pricedFetchOptions } from "@/lib/data/fetch-options"
import type { PriceBreak } from "@/lib/util/price-breaks"

export type PriceBreaksByVariant = Record<string, PriceBreak[]>

/**
 * The buyer's quantity prices. Without them the page still shows the price of
 * one, and the cart charges the right amount either way.
 */
export const listPriceBreaks = async (
  variantIds: string[],
  regionId: string
): Promise<PriceBreaksByVariant> => {
  if (!variantIds.length) return {}

  const headers = { ...(await getAuthHeaders()) }

  return sdk.client
    .fetch<{ price_breaks: PriceBreaksByVariant }>(
      "/store/wholesale/price-breaks",
      {
        query: { region_id: regionId, variant_id: variantIds.join(",") },
        headers,
        ...pricedFetchOptions,
      }
    )
    .then(({ price_breaks }) => price_breaks)
    .catch((error: unknown) => {
      console.error("Could not load the quantity prices", error)
      return {}
    })
}
