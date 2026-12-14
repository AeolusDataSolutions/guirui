"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { revalidateTag } from "next/cache"
import { getAuthHeaders, getCacheOptions, getCacheTag } from "./cookies"
import { HttpTypes } from "@medusajs/types"

export const retrieveOrder = async (id: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  // Per-user and used for tracking: always read fresh, never from the cache.
  return sdk.client
    .fetch<HttpTypes.StoreOrderResponse>(`/store/orders/${id}`, {
      method: "GET",
      query: {
        // Medusa strips fulfillment labels and order metadata from this route.
        // Tracking and the flight credit code come from retrieveOrderPostPurchase.
        fields:
          "*payment_collections.payments,*items,*items.metadata,*items.variant,*items.product,*items.detail,*fulfillments,+order_code.code",
      },
      headers,
      cache: "no-store",
    })
    .then(({ order }) => order)
    .catch((err) => medusaError(err))
}

export const listOrders = async (
  limit: number = 10,
  offset: number = 0,
  filters?: Record<string, unknown>
) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("orders")),
  }

  return sdk.client
    .fetch<HttpTypes.StoreOrderListResponse>(`/store/orders`, {
      method: "GET",
      query: {
        limit,
        offset,
        order: "-created_at",
        fields: "*items,+items.metadata,*items.variant,*items.product,+order_code.code",
        ...filters,
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ orders }) => orders)
    .catch((err) => medusaError(err))
}

export type TransferRequestState = {
  success: boolean
  error: string | null
  email: string | null
}

const TRANSFER_FALLBACK_ERROR =
  "We couldn't send the transfer request. Please try again in a moment."

/**
 * Asks the backend to move a past guest order into the signed-in account. The
 * shopper names the order by the order number (GR-XXXXXX) on their confirmation; the backend
 * matches it against the account email and emails the confirmation link there.
 */
export const createTransferRequest = async (
  _state: TransferRequestState,
  formData: FormData
): Promise<TransferRequestState> => {
  const orderCode = String(formData.get("order_code") ?? "").trim()

  if (!orderCode) {
    return { success: false, error: "Enter your order number.", email: null }
  }

  const headers = await getAuthHeaders()

  try {
    const result = await sdk.client.fetch<{ order_code: string; email: string }>(
      "/store/orders/transfer-request",
      {
        method: "POST",
        headers,
        body: { order_code: orderCode },
      }
    )
    return { success: true, error: null, email: result.email }
  } catch (err) {
    // The backend words its refusals for shoppers; anything without an HTTP
    // status (a network failure) gets the generic line instead.
    const failure = err as { status?: number; message?: string }
    const friendly =
      typeof failure.status === "number" && failure.message
        ? failure.message
        : TRANSFER_FALLBACK_ERROR
    return { success: false, error: friendly, email: null }
  }
}

export const acceptTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  const result = await sdk.store.order
    .acceptTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))

  if (result.success) {
    // The order now belongs to this account: drop cached order lists.
    revalidateTag(await getCacheTag("orders"))
  }

  return result
}

export const declineTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  return await sdk.store.order
    .declineTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))
}
