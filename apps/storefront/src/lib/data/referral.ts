import { sdk } from "@lib/config"
import { isMissingEmailError } from "@lib/util/referral"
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
 * left alone. This runs inside add-to-cart and checkout and must never make
 * them fail.
 *
 * Ambassador promotions share one campaign budget limited to one use per cart
 * email (Medusa 2.23, see integration-tests/http/ambassador-promotion-budget.spec.ts):
 * - no email on the cart: Medusa rejects the code, so we do nothing and keep
 *   the cookie. It is applied once checkout has the email.
 * - email already used an ambassador code: Medusa answers 200 and leaves the
 *   code off the cart. The cookie is pointless then, so it is cleared.
 * - any other rejection (unknown or expired code): the cookie is cleared.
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
      { fields: "email,*promotions" },
      headers
    )

    const promotions = cart.promotions ?? []
    if (promotions.some((p) => p.code && !p.is_automatic)) {
      return
    }

    if (!cart.email) {
      return
    }

    try {
      const updated = await sdk.store.cart.update(
        cartId,
        { promo_codes: [code] },
        { fields: "*promotions" },
        headers
      )
      const applied = (updated.cart?.promotions ?? []).some(
        (p) => p.code?.toUpperCase() === code.toUpperCase()
      )
      if (!applied) {
        await clearReferralCode()
      }
    } catch (error) {
      if (!isMissingEmailError(errorText(error))) {
        await clearReferralCode()
      }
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

/**
 * The referral code the shopper holds that is not on this cart yet, for the
 * "will be applied at checkout" line. Null when there is none.
 */
export async function getPendingReferralCode(
  cart: { promotions?: { code?: string | null }[] | null } | null
): Promise<string | null> {
  try {
    const code = await getReferralCode()
    if (!code || !cart) {
      return null
    }
    const onCart = (cart.promotions ?? []).some(
      (p) => p.code?.toUpperCase() === code.toUpperCase()
    )
    return onCart ? null : code
  } catch {
    return null
  }
}

function errorText(error: unknown): string {
  const e = error as { response?: { data?: { message?: string } }; message?: string }
  return e?.response?.data?.message || e?.message || ""
}
