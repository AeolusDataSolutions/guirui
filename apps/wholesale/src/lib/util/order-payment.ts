import {
  formatCardBrand,
  formatCardExpiry,
  formatCardLabel,
  formatPaymentMethodType,
} from "./payment-summary"

type PaymentLike = {
  data?: Record<string, unknown> | null
}

export type OrderPaymentDescription = {
  kind: "card" | "wallet" | "other" | "unknown"
  /** Card brand key (e.g. "visa") when known. */
  brand: string | null
  /** "Visa •••• 4242", "Apple Pay •••• 4242", "Klarna"; null when nothing is known. */
  primary: string | null
  /** "Expires 01/28" when the card expiry is known. */
  secondary: string | null
}

const UNKNOWN: OrderPaymentDescription = {
  kind: "unknown",
  brand: null,
  primary: null,
  secondary: null,
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null

const asString = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined

/**
 * Describes how an order was paid from the Stripe payment's `data`. The
 * `payment_method` is the expanded PaymentMethod object for new payments but
 * may be a bare id string or missing on older ones: those fall back to
 * "unknown" so the caller shows the provider's generic label.
 */
export function describeOrderPayment(
  payment: PaymentLike
): OrderPaymentDescription {
  const method = asRecord(payment.data?.payment_method)
  const type = asString(method?.type)
  if (!method || !type) {
    return UNKNOWN
  }

  if (type !== "card") {
    return {
      kind: "other",
      brand: null,
      primary: formatPaymentMethodType(type),
      secondary: null,
    }
  }

  const card = asRecord(method.card)
  const brand = asString(card?.brand) ?? null
  const last4 = asString(card?.last4)
  const walletType = asString(asRecord(card?.wallet)?.type)
  const walletLabel = walletType ? formatPaymentMethodType(walletType) : null
  const secondary = formatCardExpiry(
    typeof card?.exp_month === "number" ? card.exp_month : undefined,
    typeof card?.exp_year === "number" ? card.exp_year : undefined
  )

  if (walletLabel) {
    return {
      kind: "wallet",
      brand,
      primary: last4 ? `${walletLabel} •••• ${last4}` : walletLabel,
      secondary,
    }
  }

  return {
    kind: "card",
    brand,
    primary: last4
      ? formatCardLabel(brand ?? undefined, last4)
      : formatCardBrand(brand ?? undefined),
    secondary,
  }
}
