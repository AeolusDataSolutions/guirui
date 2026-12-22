import { sdk } from "@lib/config"
import { fillPostPurchaseName } from "./profile-name"
import { revalidateTag } from "next/cache"
import { clearClaimableOrder, getCacheTag, getClaimableOrder } from "./cookies"

/**
 * Hands the order this browser placed as a guest to the account that just
 * signed in or signed up. The backend accepts it only when the completed
 * cart id matches the order and the account email matches the order email, so
 * the cookie is the proof of purchase, never the email alone.
 *
 * Never throws: a failed claim must not break sign-in. A refusal from the
 * backend (4xx) is final, so the cookie is dropped; a network or server error
 * keeps it for the next sign-in within its 24 hours.
 */
export async function claimPendingOrder(token: string): Promise<void> {
  let claimable: Awaited<ReturnType<typeof getClaimableOrder>> = null
  try {
    claimable = await getClaimableOrder()
  } catch {
    return
  }

  if (!claimable) {
    return
  }

  try {
    await sdk.client.fetch("/store/customers/me/claim-order", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: claimable,
    })
  } catch (error) {
    const status = (error as { status?: number })?.status
    console.warn("Claiming the guest order failed", {
      status: typeof status === "number" ? status : null,
    })
    if (typeof status === "number" && status >= 400 && status < 500) {
      await forgetClaimableOrder()
    }
    return
  }

  await forgetClaimableOrder()
  revalidateTag(await getCacheTag("orders"))
  await fillPostPurchaseName(token, claimable.order_id)
  revalidateTag(await getCacheTag("customers"))
}

async function forgetClaimableOrder(): Promise<void> {
  try {
    await clearClaimableOrder()
  } catch {
    // The cookie expires on its own after 24 hours.
  }
}
