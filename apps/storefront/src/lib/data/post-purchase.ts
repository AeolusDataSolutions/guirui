"use server"

import { sdk } from "@lib/config"

export type PostPurchaseLabel = {
  tracking_number: string | null
  tracking_url: string | null
}

export type PostPurchaseFulfillment = {
  id: string
  shipped_at: string | null
  delivered_at: string | null
  canceled_at: string | null
  labels: PostPurchaseLabel[]
}

export type PostPurchase = {
  flight_credit_code: string | null
  fulfillments: PostPurchaseFulfillment[]
}

/**
 * Tracking labels and the Flight credit code for an order. Medusa's store order
 * route strips both, so they come from the post-purchase endpoint. Never throws:
 * a null result means the page should fall back to its plain order view.
 */
export async function retrieveOrderPostPurchase(
  orderId: string
): Promise<PostPurchase | null> {
  try {
    const data = await sdk.client.fetch<PostPurchase>(
      `/store/orders/${encodeURIComponent(orderId)}/post-purchase`,
      { method: "GET", cache: "no-store" }
    )

    return {
      flight_credit_code: data?.flight_credit_code ?? null,
      fulfillments: data?.fulfillments ?? [],
    }
  } catch {
    return null
  }
}
