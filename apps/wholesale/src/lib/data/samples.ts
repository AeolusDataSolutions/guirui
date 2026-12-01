import "server-only"

import { sdk } from "@/lib/config"
import { getAuthHeaders } from "@/lib/data/cookies"
import { pricedFetchOptions } from "@/lib/data/fetch-options"

/** Samples this business already ordered. The backend refuses them either way. */
export const listOrderedSamples = async (): Promise<string[]> => {
  const headers = { ...(await getAuthHeaders()) }

  return sdk.client
    .fetch<{ ordered_variant_ids: string[] }>("/store/wholesale/samples", {
      headers,
      ...pricedFetchOptions,
    })
    .then(({ ordered_variant_ids }) => ordered_variant_ids)
    .catch((error: unknown) => {
      console.error("Could not load the ordered samples", error)
      return []
    })
}
