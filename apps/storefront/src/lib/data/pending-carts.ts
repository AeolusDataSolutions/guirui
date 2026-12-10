import "server-only"

import { sdk } from "@lib/config"
import { keepLivePendingCarts } from "@lib/util/pending-carts"
import { HttpTypes } from "@medusajs/types"

import { getAuthHeaders, getPendingCartIds } from "./cookies"

/**
 * The split-checkout carts that really still need checkout: each queued id
 * is looked up and kept only when the cart exists, is open and has items.
 * Read-only: a stale queue is ignored here, never rewritten (cookies cannot
 * be set while rendering a server component).
 */
export async function getLivePendingCarts(
  currentCartId?: string | null
): Promise<HttpTypes.StoreCart[]> {
  const ids = await getPendingCartIds()
  if (ids.length === 0) {
    return []
  }

  const headers = { ...(await getAuthHeaders()) }
  const carts = await Promise.all(
    ids.map((id) =>
      sdk.client
        .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${encodeURIComponent(id)}`, {
          method: "GET",
          query: { fields: "id,completed_at,*items" },
          headers,
          cache: "no-store",
        })
        .then(({ cart }) => cart)
        .catch(() => null)
    )
  )

  return keepLivePendingCarts(carts, currentCartId)
}
