"use server"

import { sdk } from "@lib/config"
import {
  parseReturnForm,
  returnErrorMessage,
} from "@modules/order/components/start-return/return-rules"

export type ReturnReason = {
  id: string
  value: string
  label: string
  description: string | null
}

/** What the customer chose, echoed back so the form can keep it after an error. */
export type ReturnFormValues = {
  itemIds: string[]
  quantities: Record<string, string>
  note: string
}

export type ReturnFormState = {
  status: "idle" | "success" | "error"
  message?: string
  returnId?: string
  values?: ReturnFormValues
}

const statusOf = (error: unknown): number | undefined => {
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === "number" ? status : undefined
}

/** Reads the start-return fields from a submitted form. */
function readReturnFields(formData: FormData) {
  const itemIds = formData.getAll("item_id").map((value) => String(value))
  const quantities: Record<string, string> = {}

  for (const id of itemIds) {
    quantities[id] = String(formData.get(`quantity_${id}`) ?? "1")
  }

  return {
    itemIds,
    quantities,
    note: String(formData.get("note") ?? ""),
    unopenedConfirmed: formData.get("unopened_confirm") === "on",
  }
}

/** Reasons offered on the return form. Empty on failure so the form still works. */
export async function listReturnReasons(): Promise<ReturnReason[]> {
  try {
    const { return_reasons } = await sdk.client.fetch<{
      return_reasons: ReturnReason[]
    }>("/store/return-reasons", { method: "GET" })

    return return_reasons ?? []
  } catch {
    return []
  }
}

/**
 * The "Return by mail" shipping option id for logged-in returns.
 * Null when online returns are unavailable or the request fails.
 */
export async function retrieveReturnShippingOption(): Promise<string | null> {
  try {
    const { shipping_option } = await sdk.client.fetch<{
      shipping_option: { id: string } | null
    }>("/store/return-shipping-option", { method: "GET" })

    return shipping_option?.id ?? null
  } catch {
    return null
  }
}

const RETURNED_MESSAGE =
  "Your return is started. Keep the items unopened and in their packaging until you send them back."

/** Starts a return for a signed-in customer. Their order id is the check. */
export async function createReturn(
  _prev: ReturnFormState,
  formData: FormData
): Promise<ReturnFormState> {
  const fields = readReturnFields(formData)
  const orderId = String(formData.get("order_id") ?? "").trim()
  const returnShippingOptionId = String(
    formData.get("return_shipping_option_id") ?? ""
  ).trim()
  const reasonId = String(formData.get("reason_id") ?? "").trim() || null

  const values: ReturnFormValues = {
    itemIds: fields.itemIds,
    quantities: fields.quantities,
    note: fields.note,
  }

  const parsed = parseReturnForm({
    orderId,
    unopenedConfirmed: fields.unopenedConfirmed,
    note: fields.note,
    items: fields.itemIds.map((id) => ({
      id,
      quantity: fields.quantities[id] ?? "0",
    })),
  })

  if (!parsed.ok) {
    return { status: "error", message: parsed.error, values }
  }

  if (!returnShippingOptionId) {
    return {
      status: "error",
      message: returnErrorMessage(undefined),
      values,
    }
  }

  try {
    const { return: created } = await sdk.client.fetch<{
      return: { id: string }
    }>("/store/returns", {
      method: "POST",
      body: {
        order_id: orderId,
        items: parsed.items.map((item) => ({
          ...item,
          reason_id: reasonId,
          note: parsed.note,
        })),
        return_shipping: { option_id: returnShippingOptionId },
      },
    })

    return { status: "success", message: RETURNED_MESSAGE, returnId: created?.id }
  } catch (error) {
    console.error("createReturn failed", statusOf(error))
    return {
      status: "error",
      message: returnErrorMessage(statusOf(error)),
      values,
    }
  }
}

/**
 * Starts a return from a signed help link. The order id never reaches the
 * browser: the backend reads it from the token and checks the email hash.
 */
export async function createGuestReturn(
  token: string,
  formData: FormData
): Promise<ReturnFormState> {
  const fields = readReturnFields(formData)

  const values: ReturnFormValues = {
    itemIds: fields.itemIds,
    quantities: fields.quantities,
    note: fields.note,
  }

  const parsed = parseReturnForm({
    orderId: token,
    unopenedConfirmed: fields.unopenedConfirmed,
    note: fields.note,
    items: fields.itemIds.map((id) => ({
      id,
      quantity: fields.quantities[id] ?? "0",
    })),
  })

  if (!parsed.ok) {
    return { status: "error", message: parsed.error, values }
  }

  try {
    const { return: created } = await sdk.client.fetch<{
      return: { id: string; status: string }
    }>(`/store/order-links/${encodeURIComponent(token)}/returns`, {
      method: "POST",
      body: {
        items: parsed.items,
        ...(parsed.note ? { note: parsed.note.slice(0, 500) } : {}),
      },
    })

    return { status: "success", message: RETURNED_MESSAGE, returnId: created?.id }
  } catch (error) {
    console.error("createGuestReturn failed", statusOf(error))
    return {
      status: "error",
      message: returnErrorMessage(statusOf(error)),
      values,
    }
  }
}
