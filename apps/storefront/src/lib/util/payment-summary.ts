/**
 * Non-sensitive description of what the shopper entered in the Stripe Payment
 * Element, used only to label the collapsed Payment step. Never holds a full
 * card number, CVC, token or billing details.
 */
export type PaymentSummary = {
  type: string
  brand?: string
  last4?: string
  expMonth?: number
  expYear?: number
}

const STORAGE_KEY = "guirui:payment-summary"

const CARD_BRANDS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
  jcb: "JCB",
  diners: "Diners Club",
  unionpay: "UnionPay",
}

const PAYMENT_METHOD_TYPES: Record<string, string> = {
  card: "Card",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
  link: "Link",
  klarna: "Klarna",
  afterpay_clearpay: "Afterpay",
  acss_debit: "Pre-authorized debit",
  affirm: "Affirm",
  cashapp: "Cash App",
  paypal: "PayPal",
  us_bank_account: "Bank account",
}

const titleCase = (value: string): string =>
  value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")

export const formatCardBrand = (brand?: string): string => {
  const key = brand?.trim().toLowerCase()
  if (!key || key === "unknown") {
    return "Card"
  }
  return CARD_BRANDS[key] ?? titleCase(key)
}

export const formatCardLabel = (brand: string | undefined, last4: string) =>
  `${formatCardBrand(brand)} •••• ${last4}`

export const formatCardExpiry = (
  month?: number,
  year?: number
): string | null => {
  if (
    !Number.isInteger(month) ||
    !Number.isInteger(year) ||
    (month as number) < 1 ||
    (month as number) > 12
  ) {
    return null
  }
  const mm = String(month).padStart(2, "0")
  const yy = String((year as number) % 100).padStart(2, "0")
  return `Expires ${mm}/${yy}`
}

export const formatPaymentMethodType = (type: string): string => {
  const key = type.trim().toLowerCase()
  return PAYMENT_METHOD_TYPES[key] ?? titleCase(key)
}

const pick = (summary: PaymentSummary): PaymentSummary => {
  const next: PaymentSummary = { type: summary.type }
  if (typeof summary.brand === "string") next.brand = summary.brand
  if (typeof summary.last4 === "string") next.last4 = summary.last4
  if (typeof summary.expMonth === "number") next.expMonth = summary.expMonth
  if (typeof summary.expYear === "number") next.expYear = summary.expYear
  return next
}

export const clearStoredPaymentSummary = (): void => {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage can be unavailable (private mode); the summary is cosmetic.
  }
}

export const writeStoredPaymentSummary = (
  sessionId: string,
  summary: PaymentSummary
): void => {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sessionId, summary: pick(summary) })
    )
  } catch {
    // ignore
  }
}

export const readStoredPaymentSummary = (
  sessionId: string
): PaymentSummary | null => {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as {
      sessionId?: unknown
      summary?: PaymentSummary
    }
    if (
      parsed.sessionId !== sessionId ||
      typeof parsed.summary?.type !== "string"
    ) {
      clearStoredPaymentSummary()
      return null
    }
    return pick(parsed.summary)
  } catch {
    clearStoredPaymentSummary()
    return null
  }
}
