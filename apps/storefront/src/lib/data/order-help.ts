"use server"

import { sdk } from "@lib/config"

export type GuestFulfillment = {
  id: string
  shipped_at: string | null
  delivered_at: string | null
  canceled_at: string | null
  labels: { tracking_number: string; tracking_url: string }[]
}

/**
 * The order as a guest's signed link shows it. The order id is deliberately
 * absent: it is the access secret for Medusa's order routes, so it never
 * reaches the browser through a link.
 */
export type GuestOrderView = {
  order_code: string | null
  created_at: string
  status: string
  fulfillment_status: string
  payment_status: string
  currency_code: string
  country_code: string
  items: {
    id: string
    product_id: string | null
    product_title: string
    product_handle: string | null
    variant_title: string | null
    thumbnail: string | null
    quantity: number
    /** Units still returnable. Sent by the backend when available. */
    returnable_quantity?: number
    unit_price: number
    total: number
  }[]
  fulfillments: GuestFulfillment[]
  shipping_address: {
    first_name: string | null
    city: string | null
    province: string | null
    postal_code: string | null
    country_code: string | null
  } | null
  summary: {
    subtotal: number
    shipping_total: number
    tax_total: number
    discount_total: number
    total: number
  }
  reviewed_product_ids: string[]
}

export type OrderLinkView = {
  kind: "help" | "review"
  product_id?: string
  order: GuestOrderView
  review_tokens?: Record<string, string>
  return_shipping_option_id?: string | null
}

/**
 * Why a signed link could not be opened. `expired` only when the backend
 * answered 410; `invalid` for 400/404; `unavailable` for 5xx or network errors.
 */
export type OrderLinkFailure = "expired" | "invalid" | "unavailable"

export type OrderLinkResult =
  | { ok: true; link: OrderLinkView }
  | { ok: false; reason: OrderLinkFailure }

export type OrderHelpFormState = {
  status: "idle" | "success" | "error"
  message?: string
  reference?: string
}

const statusOf = (error: unknown): number | null => {
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === "number" ? status : null
}

/** Resolves a signed help or review token. Never cached: fulfillments change. */
export async function retrieveOrderLink(
  token: string
): Promise<OrderLinkResult> {
  try {
    const link = await sdk.client.fetch<OrderLinkView>(
      `/store/order-links/${encodeURIComponent(token)}`,
      { method: "GET", cache: "no-store" }
    )

    return { ok: true, link }
  } catch (error) {
    const status = statusOf(error)

    if (status === 410) return { ok: false, reason: "expired" }
    if (status === 400 || status === 404) return { ok: false, reason: "invalid" }

    console.error("retrieveOrderLink failed", status)
    return { ok: false, reason: "unavailable" }
  }
}
