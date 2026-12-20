import { MedusaError } from "@medusajs/framework/utils"
import type { LineFacts, OrderFacts } from "./order-facts"
import { normalizeProvince } from "./provinces"
import type {
  ChitChatsShipment,
  Manufacturer,
  Parcel,
  SelectedItem,
  ShipmentLinePayload,
  ShipmentPayload,
} from "./types"

const refuse = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

const TEA_HS_PREFIX = "0902"
const money = (amount: number): string => (Math.round(amount * 100) / 100).toFixed(2)
const digitsOnly = (code: string): string => code.replace(/[^0-9]/g, "")

export type QuoteRate = {
  postage_type: string
  description: string
  delivery_time: string
  tracking: string
  amount_cad: string
  tariff_cad: string | null
}

/** Money as whole cents, so "12.5" and "12.50" compare equal. NaN if not a number. */
export const toCents = (amount: string | number): number =>
  Math.round(Number(amount) * 100)

export function assertShippableOrder(order: OrderFacts): void {
  if (order.status === "canceled") {
    refuse("This order is canceled, so no label can be bought for it.")
  }
  const country = order.address.country_code
  if (country !== "us" && country !== "ca") {
    refuse("Chit Chats labels are for the United States and Canada only.")
  }
}

/** Picks the chosen lines. Refuses duplicates, unknown lines and too many units. */
export function selectLines(
  order: OrderFacts,
  selected: readonly SelectedItem[],
): { line: LineFacts; quantity: number }[] {
  if (selected.length === 0) {
    refuse("Choose at least one item for the label.")
  }
  const byId = new Map(order.items.map((line) => [line.id, line]))
  const seen = new Set<string>()
  return selected.map(({ id, quantity }) => {
    const line = byId.get(id)
    if (!line) {
      return refuse(`Item ${id} is not part of this order.`)
    }
    if (seen.has(id)) {
      refuse(`${line.title} is listed twice.`)
    }
    seen.add(id)
    if (!Number.isInteger(quantity) || quantity <= 0) {
      refuse(`The quantity for ${line.title} must be a whole number above 0.`)
    }
    if (quantity > line.unfulfilled) {
      refuse(
        `Only ${line.unfulfilled} of ${line.title} is left to ship, not ${quantity}.`,
      )
    }
    if (!line.requires_shipping) {
      refuse(`${line.title} does not need shipping.`)
    }
    if (!line.sku) {
      refuse(`${line.title} has no SKU, so the label cannot be checked against it.`)
    }
    return { line, quantity }
  })
}

/** Mixed shipping profiles cannot share one fulfillment. Returns the one profile. */
export function singleProfile(
  chosen: readonly { line: LineFacts }[],
): string {
  const profiles = new Set(chosen.map(({ line }) => line.profile_id))
  if (profiles.size > 1) {
    refuse(
      "These items use different shipping profiles. Buy a separate label for each profile.",
    )
  }
  const [profile] = [...profiles]
  if (!profile) {
    refuse("These items have no shipping profile.")
  }
  return profile as string
}

function destination(order: OrderFacts) {
  const { address } = order
  const name =
    `${address.first_name} ${address.last_name}`.trim() || address.company
  const province = normalizeProvince(address.country_code, address.province)
  const missing = [
    ["name", name],
    ["street", address.address_1],
    ["city", address.city],
    ["postal code", address.postal_code],
  ]
    .filter(([, value]) => !value)
    .map(([label]) => label)
  if (missing.length > 0) {
    refuse(`The shipping address is missing: ${missing.join(", ")}.`)
  }
  if (!province) {
    refuse(
      `The province or state "${address.province}" is not recognised for ${address.country_code.toUpperCase()}.`,
    )
  }
  return { name, province: province as string }
}

/**
 * What customs sees. The customs value is only for items with no price at all
 * (the free sample box). It must never replace a real price paid or listed,
 * because customs needs the true price of sold goods.
 */
function declaredUnit(line: LineFacts): number {
  const value =
    line.paid_unit > 0
      ? line.paid_unit
      : line.list_unit > 0
        ? line.list_unit
        : (line.customs_unit ?? 0)
  if (!(value > 0)) {
    refuse(
      `${line.title} has no price to declare for customs. Fix its price or set a customs value on the product before buying a label.`,
    )
  }
  return value
}

function customs(line: LineFacts, country: string): { hs?: string; origin?: string } {
  const hs = digitsOnly(line.hs_code)
  const origin = line.origin_country.toUpperCase()
  if (country === "us") {
    if (hs === "" || origin === "") {
      refuse(
        `${line.title} needs an HS code and a country of origin for US shipments. Set them on the product page.`,
      )
    }
    if (hs.length !== 10) {
      refuse(`The HS code of ${line.title} must have 10 digits (it has ${hs.length}).`)
    }
  }
  return { hs: hs || undefined, origin: origin || undefined }
}

function manufacturerFields(manufacturer: Manufacturer): Partial<ShipmentLinePayload> {
  return {
    manufacturer_contact: manufacturer.contact,
    manufacturer_street: manufacturer.street,
    manufacturer_city: manufacturer.city,
    manufacturer_postal_code: manufacturer.postal_code,
    manufacturer_province_code: manufacturer.province_code,
    manufacturer_country_code: manufacturer.country_code,
  }
}

function toLinePayload(
  { line, quantity }: { line: LineFacts; quantity: number },
  order: OrderFacts,
  manufacturer: Manufacturer | null,
): ShipmentLinePayload {
  const { hs, origin } = customs(line, order.address.country_code)
  const isTea = hs?.startsWith(TEA_HS_PREFIX) === true
  return {
    quantity,
    description: line.title,
    value_amount: money(declaredUnit(line)),
    currency_code: order.currency_code,
    ...(hs ? { hs_tariff_code: hs } : {}),
    ...(origin ? { origin_country: origin } : {}),
    sku_code: line.sku,
    ...(line.weight_g !== null ? { weight: line.weight_g, weight_unit: "g" as const } : {}),
    ...(isTea && manufacturer ? manufacturerFields(manufacturer) : {}),
  }
}

function currencyOf(order: OrderFacts): "usd" | "cad" {
  const currency = order.currency_code
  if (currency !== "usd" && currency !== "cad") {
    refuse(`Chit Chats takes USD or CAD orders, not ${currency.toUpperCase()}.`)
  }
  return currency as "usd" | "cad"
}

function assertParcel(parcel: Parcel): void {
  const dimensions = [parcel.weight_g, parcel.length_cm, parcel.width_cm, parcel.height_cm]
  if (!dimensions.every((value) => Number.isFinite(value) && value > 0)) {
    refuse("The parcel weight and size must all be above 0.")
  }
}

/** The body for POST /shipments. Throws a clear error when the order cannot ship. */
export function buildShipmentPayload(input: {
  order: OrderFacts
  selected: readonly SelectedItem[]
  parcel: Parcel
  manufacturer: Manufacturer | null
}): ShipmentPayload {
  const { order, selected, parcel, manufacturer } = input
  assertShippableOrder(order)
  assertParcel(parcel)
  const chosen = selectLines(order, selected)
  singleProfile(chosen)
  const { name, province } = destination(order)
  const currency = currencyOf(order)
  const lines = chosen.map((entry) => toLinePayload(entry, order, manufacturer))
  const total = lines.reduce(
    (sum, line) => sum + Number(line.value_amount) * line.quantity,
    0,
  )
  const { address } = order
  return {
    name,
    address_1: address.address_1,
    ...(address.address_2 ? { address_2: address.address_2 } : {}),
    city: address.city,
    province_code: province,
    postal_code: address.postal_code,
    country_code: address.country_code.toUpperCase(),
    ...(order.email ? { email: order.email } : {}),
    package_contents: "merchandise",
    value: money(total),
    value_currency: currency,
    order_id: order.id,
    order_store: "other",
    package_type: parcel.package_type,
    weight_unit: "g",
    weight: parcel.weight_g,
    size_unit: "cm",
    size_x: parcel.length_cm,
    size_y: parcel.width_cm,
    size_z: parcel.height_cm,
    postage_type: "unknown",
    ship_date: "today",
    line_items: lines,
  }
}

/** Rates for the widget, cheapest first. */
export function toQuoteRates(shipment: ChitChatsShipment): QuoteRate[] {
  return shipment.rates
    .filter((rate) => Number.isFinite(Number(rate.payment_amount)))
    .map((rate) => ({
      postage_type: rate.postage_type,
      description: rate.postage_description || rate.postage_type,
      delivery_time: rate.delivery_time_description ?? "",
      tracking: rate.tracking_type_description ?? "",
      amount_cad: rate.payment_amount,
      tariff_cad: rate.tariff_fee ?? null,
    }))
    .sort((a, b) => toCents(a.amount_cad) - toCents(b.amount_cad))
}

/** SKU -> units, summed. Used to compare an order's lines with a shipment's. */
export function skuTotals(
  lines: readonly { sku: string; quantity: number }[],
): Map<string, number> {
  const totals = new Map<string, number>()
  for (const { sku, quantity } of lines) {
    totals.set(sku, (totals.get(sku) ?? 0) + quantity)
  }
  return totals
}

export function sameTotals(a: Map<string, number>, b: Map<string, number>): boolean {
  return a.size === b.size && [...a].every(([sku, quantity]) => b.get(sku) === quantity)
}
