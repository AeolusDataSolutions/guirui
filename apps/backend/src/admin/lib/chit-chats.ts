import { sdk } from "./client"

export type ChitChatsMode = "sandbox" | "live"
export type PackageType = "parcel" | "thick_envelope" | "envelope"

export type ChitChatsItem = {
  id: string
  title: string
  sku: string | null
  /** Still unfulfilled. */
  quantity: number
  weight_g: number | null
}

export type ChitChatsLabel = {
  fulfillment_id: string
  shipment_id: string
  status: string | null
  postage_type: string
  amount_cad: string | null
  tracking_number: string | null
  tracking_url: string | null
  label_pdf_url: string | null
  shipped: boolean
  unavailable: boolean
}

export type ChitChatsState = {
  enabled: boolean
  mode: ChitChatsMode
  items: ChitChatsItem[]
  labels: ChitChatsLabel[]
}

export type ItemQuantity = { id: string; quantity: number }

export type Parcel = {
  package_type: PackageType
  weight_g: number
  length_cm: number
  width_cm: number
  height_cm: number
}

export type Rate = {
  postage_type: string
  description: string
  delivery_time: string
  tracking: string
  amount_cad: string
  tariff_cad: string | null
}

export type Quote = { shipment_id: string; rates: Rate[] }

export type QuoteRequest = {
  items: ItemQuantity[]
  parcel: Parcel
  replace_shipment_id?: string
}

export type BuyRequest = {
  shipment_id: string
  postage_type: string
  expected_amount: string
  items: ItemQuantity[]
}

export const PACKAGE_TYPES: { value: PackageType; label: string }[] = [
  { value: "parcel", label: "Parcel" },
  { value: "thick_envelope", label: "Thick envelope" },
  { value: "envelope", label: "Envelope" },
]

/** Raw text of the form fields, so half-typed numbers survive. */
export type ParcelForm = {
  package_type: PackageType
  weight_g: string
  length_cm: string
  width_cm: string
  height_cm: string
}

export const CHIT_CHATS_QUERY_KEY = "order-chit-chats"

export const chitChatsQueryKey = (orderId: string) =>
  [CHIT_CHATS_QUERY_KEY, orderId] as const

/** "CA$13.59" from a decimal string. Missing or unreadable values give "-". */
export function formatCad(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") {
    return "-"
  }
  const value = Number(amount)
  return Number.isFinite(value) ? `CA$${value.toFixed(2)}` : "-"
}

/** Total weight in grams of the chosen quantities. Items without a weight add nothing. */
export function totalWeightGrams(
  items: ChitChatsItem[],
  quantities: Record<string, number>
): number {
  return items.reduce((sum, item) => {
    const quantity = quantities[item.id] ?? 0
    return sum + (item.weight_g ?? 0) * quantity
  }, 0)
}

/** Every item at its full remaining quantity. */
export function defaultQuantities(items: ChitChatsItem[]): Record<string, number> {
  return Object.fromEntries(items.map((item) => [item.id, item.quantity]))
}

/** Chosen items with a quantity above zero. */
export function selectedItems(
  items: ChitChatsItem[],
  quantities: Record<string, number>
): ItemQuantity[] {
  return items
    .map((item) => ({ id: item.id, quantity: quantities[item.id] ?? 0 }))
    .filter((entry) => entry.quantity > 0)
}

/** Keeps a typed quantity a whole number between 0 and the remaining amount. */
export function clampQuantity(value: string, max: number): number {
  const parsed = Math.floor(Number(value))
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0
  }
  return Math.min(parsed, max)
}

export type ParcelErrors = Partial<
  Record<"items" | "weight_g" | "length_cm" | "width_cm" | "height_cm", string>
>

const isPositiveNumber = (value: string): boolean => {
  if (value.trim() === "") {
    return false
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0
}

const DIMENSION_LABELS = {
  length_cm: "Length",
  width_cm: "Width",
  height_cm: "Height",
} as const

/** Empty object means the form can ask for rates. */
export function validateQuoteForm(
  selected: ItemQuantity[],
  parcel: ParcelForm
): ParcelErrors {
  const errors: ParcelErrors = {}
  if (selected.length === 0) {
    errors.items = "Choose at least one item to ship."
  }
  if (!isPositiveNumber(parcel.weight_g)) {
    errors.weight_g = "Enter a weight in grams above zero."
  }
  for (const key of ["length_cm", "width_cm", "height_cm"] as const) {
    if (!isPositiveNumber(parcel[key])) {
      errors[key] = `${DIMENSION_LABELS[key]} must be above zero.`
    }
  }
  return errors
}

export function hasErrors(errors: ParcelErrors): boolean {
  return Object.keys(errors).length > 0
}

/** Only call after validateQuoteForm returned no errors. */
export function toParcel(form: ParcelForm): Parcel {
  return {
    package_type: form.package_type,
    weight_g: Math.round(Number(form.weight_g)),
    length_cm: Number(form.length_cm),
    width_cm: Number(form.width_cm),
    height_cm: Number(form.height_cm),
  }
}

export function findRate(rates: Rate[], postageType: string): Rate | undefined {
  return rates.find((rate) => rate.postage_type === postageType)
}

/** Server message when the error carries one, otherwise a plain fallback. */
export function errorText(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== "") {
    return error.message
  }
  return "Something went wrong. Please try again."
}

export const fetchChitChats = (orderId: string): Promise<{ chit_chats: ChitChatsState }> =>
  sdk.client.fetch<{ chit_chats: ChitChatsState }>(
    `/admin/orders/${orderId}/chit-chats`
  )

export const requestQuote = (
  orderId: string,
  body: QuoteRequest
): Promise<{ quote: Quote }> =>
  sdk.client.fetch<{ quote: Quote }>(`/admin/orders/${orderId}/chit-chats/quotes`, {
    method: "POST",
    body,
  })

export const buyLabel = (
  orderId: string,
  body: BuyRequest
): Promise<{ fulfillment: { id: string } }> =>
  sdk.client.fetch<{ fulfillment: { id: string } }>(
    `/admin/orders/${orderId}/chit-chats/labels`,
    { method: "POST", body }
  )

export const cancelLabel = (orderId: string, fulfillmentId: string): Promise<unknown> =>
  sdk.client.fetch(
    `/admin/orders/${orderId}/fulfillments/${fulfillmentId}/cancel`,
    { method: "POST", body: {} }
  )
