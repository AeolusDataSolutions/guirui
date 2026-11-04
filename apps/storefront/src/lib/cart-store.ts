"use client"

import { HttpTypes } from "@medusajs/types"
import { useSyncExternalStore } from "react"

type Cart = HttpTypes.StoreCart | null | undefined

/**
 * Latest cart returned by a client-side cart mutation (add to cart).
 *
 * The header cart normally refreshes from the RSC payload a server action
 * triggers via revalidateTag(), but the Next.js router does not always commit
 * that payload. Publishing the action's own return value here lets the header
 * update regardless, and the server-provided cart takes over again as soon as
 * it is newer.
 */
let published: HttpTypes.StoreCart | null = null
const listeners = new Set<() => void>()

export function publishCart(cart: Cart) {
  if (!cart) {
    return
  }
  published = cart
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => published
const getServerSnapshot = () => null

/**
 * The cart to display: the published one while it is the same cart and at
 * least as new as the server-rendered one, otherwise the server-rendered one.
 */
export function useLatestCart(serverCart: Cart): Cart {
  const latest = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (!latest) {
    return serverCart
  }
  if (!serverCart || serverCart.id !== latest.id) {
    return latest
  }

  return new Date(latest.updated_at ?? 0) >= new Date(serverCart.updated_at ?? 0)
    ? latest
    : serverCart
}
