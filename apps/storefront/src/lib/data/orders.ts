"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { getAuthHeaders, getCacheOptions } from "./cookies"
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
          "*payment_collections.payments,*items,*items.metadata,*items.variant,*items.product,*items.detail,*fulfillments",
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
        fields: "*items,+items.metadata,*items.variant,*items.product",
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
 * shopper names the order by the number on their confirmation and the email
 * used at checkout; the confirmation link is emailed to that address.
 */
export const createTransferRequest = async (
  _state: TransferRequestState,
  formData: FormData
): Promise<TransferRequestState> => {
  const orderNumber = String(formData.get("order_number") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim()

  if (!orderNumber) {
    return { success: false, error: "Enter your order number.", email: null }
  }
  if (!email) {
    return {
      success: false,
      error: "Enter the email you used at checkout.",
      email: null,
    }
  }

  const headers = await getAuthHeaders()

  try {
    await sdk.client.fetch("/store/orders/transfer-request", {
      method: "POST",
      headers,
      body: { order_number: orderNumber, email },
    })
    return { success: true, error: null, email }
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

  return await sdk.store.order
    .acceptTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))
}

export const declineTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  return await sdk.store.order
    .declineTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }))
}
