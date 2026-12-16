"use server"

import { sdk } from "@/lib/config"
import { getAuthHeaders } from "@/lib/data/cookies"

export type BulkQuoteOrderType = "one_time" | "recurring"
export type BulkQuoteCadence = "monthly" | "bimonthly" | "quarterly"
export type BulkQuoteTimeline =
  | "within_2_weeks"
  | "one_to_two_months"
  | "planning_ahead"

export type BulkQuoteRequestPayload = {
  product_title: string
  variant_sku?: string
  quantity: number
  order_type: BulkQuoteOrderType
  cadence?: BulkQuoteCadence
  timeline: BulkQuoteTimeline
  currency_code?: string
  notes?: string
}

export type BulkQuoteRequestResult =
  | { ok: true }
  | { ok: false; error: string }

export async function submitBulkQuoteRequest(
  payload: BulkQuoteRequestPayload
): Promise<BulkQuoteRequestResult> {
  const headers = await getAuthHeaders()

  try {
    await sdk.client.fetch<{ ok: boolean }>("/store/wholesale/quote-request", {
      method: "POST",
      body: payload,
      headers,
      cache: "no-store",
    })
    return { ok: true }
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Could not send your quote request. Please try again."
    return { ok: false, error: message }
  }
}
