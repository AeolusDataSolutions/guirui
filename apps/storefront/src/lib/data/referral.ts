import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import {
  clearReferralCode,
  getAuthHeaders,
  getCacheTag,
  getReferralCode,
} from "./cookies"

/**
 * Applies the ambassador code from the referral cookie to the cart. Only one
 * discount code counts per order, so a cart that already has a manual code is
 * left alone. This runs inside add-to-cart and must never make it fail: a
 * code Medusa rejects (unknown, expired) is forgotten and the error swallowed.
 */
export async function applyReferralCode(cartId: string): Promise<void> {
  try {
    const code = await getReferralCode()
    if (!code) {
      return
    }

    const headers = { ...(await getAuthHeaders()) }
    const { cart } = await sdk.store.cart.retrieve(
      cartId,
      { fields: "*promotions" },
      headers
    )

    if ((cart.promotions ?? []).some((p) => p.code && !p.is_automatic)) {
      return
    }

    try {
      await sdk.store.cart.update(cartId, { promo_codes: [code] }, {}, headers)
    } catch {
      await clearReferralCode()
      return
    }

    revalidateTag(await getCacheTag("carts"))
    revalidateTag(await getCacheTag("fulfillment"))
  } catch {
    // Referral is best effort.
  }
}

/** Forget the referral when the shopper removes that very code from the cart. */
export async function clearReferralIfMatches(code: string): Promise<void> {
  try {
    const stored = await getReferralCode()
    if (stored && stored.toUpperCase() === code.trim().toUpperCase()) {
      await clearReferralCode()
    }
  } catch {
    // Best effort.
  }
}
