import {
  isWholesaleChannel,
  type SalesChannelLike,
} from "./wholesale"

export type GateCart = {
  sales_channel?: SalesChannelLike
  customer_id?: string | null
  customer?: {
    employee?: { company?: { status?: string | null } | null } | null
  } | null
}

export type GateDecision =
  | { allowed: true }
  | {
      allowed: false
      reason: "not_signed_in" | "no_company" | "company_not_approved"
      message: string
    }

export const GATE_MESSAGES = {
  not_signed_in: "Sign in to order from the wholesale site.",
  no_company:
    "Your account does not have a wholesale company yet. Apply for a wholesale account first.",
  company_not_approved: "Your wholesale account is not approved.",
} as const

export const UNPAID_FULFILLMENT_MESSAGE =
  "This wholesale order has not been paid yet, so it cannot be fulfilled."

const refuse = (reason: keyof typeof GATE_MESSAGES): GateDecision => ({
  allowed: false,
  reason,
  message: GATE_MESSAGES[reason],
})

/**
 * Wholesale-channel carts need a signed-in customer whose company is exactly
 * "approved". Anything else (unknown, missing or null status) is refused.
 * Carts on any other channel, or on none, are never touched.
 */
export const decideWholesaleCartAccess = (cart: GateCart): GateDecision => {
  if (!isWholesaleChannel(cart.sales_channel)) {
    return { allowed: true }
  }
  if (!cart.customer_id) {
    return refuse("not_signed_in")
  }
  const company = cart.customer?.employee?.company
  if (!company) {
    return refuse("no_company")
  }
  return company.status === "approved"
    ? { allowed: true }
    : refuse("company_not_approved")
}

export type FulfillmentOrder = {
  sales_channel?: SalesChannelLike
  total?: unknown
  payment_collections?: { status?: string | null }[] | null
}

/**
 * Captured means at least one payment collection exists and every one is
 * "completed" (Medusa marks a collection completed once its payment is fully
 * captured). Fails closed on missing data.
 */
export const isPaymentCaptured = (order: FulfillmentOrder): boolean => {
  const collections = order.payment_collections
  return (
    Array.isArray(collections) &&
    collections.length > 0 &&
    collections.every((collection) => collection?.status === "completed")
  )
}

/** An order of free samples has no payment to capture. */
const owesNothing = ({ total }: FulfillmentOrder): boolean =>
  total != null && Number(total) === 0

export const decideFulfillment = (
  order: FulfillmentOrder,
): { allowed: true } | { allowed: false; message: string } => {
  if (!isWholesaleChannel(order.sales_channel)) {
    return { allowed: true }
  }
  return owesNothing(order) || isPaymentCaptured(order)
    ? { allowed: true }
    : { allowed: false, message: UNPAID_FULFILLMENT_MESSAGE }
}

export type CatalogCustomer = {
  employee?: { company?: { status?: string | null } | null } | null
} | null | undefined

export type CatalogDecision =
  | { allowed: true; showPrices: boolean }
  | { allowed: false; status: 401 | 403; message: string }

export const CATALOG_MESSAGES = {
  not_signed_in: "Sign in to see the wholesale catalog.",
  no_company: GATE_MESSAGES.no_company,
  inactive: "Your wholesale account is not active.",
} as const

/**
 * Who may read the wholesale catalog through the Store API. An approved company
 * sees everything, a pending one sees products without prices, and everyone
 * else is refused. Unknown, missing or null statuses are refused.
 */
export const decideCatalogAccess = (
  customer: CatalogCustomer,
): CatalogDecision => {
  if (!customer) {
    return { allowed: false, status: 401, message: CATALOG_MESSAGES.not_signed_in }
  }
  const company = customer.employee?.company
  if (!company) {
    return { allowed: false, status: 403, message: CATALOG_MESSAGES.no_company }
  }
  if (company.status === "approved") {
    return { allowed: true, showPrices: true }
  }
  return company.status === "pending"
    ? { allowed: true, showPrices: false }
    : { allowed: false, status: 403, message: CATALOG_MESSAGES.inactive }
}

const PRICE_KEYS = new Set(["calculated_price", "prices", "price_set"])

/** Returns a copy of a JSON response with every price removed. */
export const withoutPrices = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(withoutPrices)
  }
  if (!value || typeof value !== "object") {
    return value
  }
  if (typeof (value as { toJSON?: unknown }).toJSON === "function") {
    return withoutPrices((value as { toJSON: () => unknown }).toJSON())
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !PRICE_KEYS.has(key))
      .map(([key, entry]) => [key, withoutPrices(entry)]),
  )
}
