import { logCommerceFailure } from "@lib/util/medusa-error"
import type { HttpTypes } from "@medusajs/types"
import { cache } from "react"

import { alignCartToCountry, retrieveCart } from "./cart"

type AlignedCart = {
  cart: HttpTypes.StoreCart | null
  switchedFrom: string | null
}

/**
 * The cart for a page under /[countryCode], already moved to that country's
 * region. Everything that reads the cart during a page render must use this:
 * a separate retrieveCart() runs in parallel with the move and returns the
 * cart in its old currency. Cached per request, so the move happens once and
 * all readers get the same result.
 */
export const retrieveAlignedCart = cache(
  async (countryCode: string): Promise<AlignedCart> => {
    // fresh: keeps the pre-move read out of fetch memoization
    const cart = await retrieveCart(undefined, undefined, { fresh: true })
    if (!cart) return { cart: null, switchedFrom: null }

    return alignCartToCountry(cart, countryCode).catch((error) => {
      logCommerceFailure("cart", error)
      return { cart, switchedFrom: null }
    })
  }
)
