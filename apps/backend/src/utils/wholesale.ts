import { MedusaError } from "@medusajs/framework/utils"

export const COMPANY_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "suspended",
] as const
export type CompanyStatus = (typeof COMPANY_STATUSES)[number]

export const BUSINESS_TYPES = ["cafe", "shop", "other"] as const
export type BusinessType = (typeof BUSINESS_TYPES)[number]

export const INQUIRY_TYPES = ["wholesale", "white_label"] as const
export type InquiryType = (typeof INQUIRY_TYPES)[number]

export const INQUIRY_TYPE_LABELS: Readonly<Record<InquiryType, string>> = {
  wholesale: "Wholesale",
  white_label: "White label",
}

export function formatInquiryTypes(
  types?: readonly string[] | null,
): string | undefined {
  if (!types?.length) return undefined
  const labels = types
    .map((type) => INQUIRY_TYPE_LABELS[type as InquiryType])
    .filter((label): label is string => Boolean(label))
  return labels.length ? labels.join(", ") : undefined
}

export const WHOLESALE_CHANNEL_HANDLE = "wholesale"
export const WHOLESALE_GROUP_HANDLE = "wholesale-approved"
export const WHOLESALE_CHANNEL_NAME = "Wholesale"
export const WHOLESALE_GROUP_NAME = "Wholesale – approved"

export const WholesaleEvents = {
  ApplicationSubmitted: "company.application_submitted",
  Approved: "company.approved",
  Rejected: "company.rejected",
  Suspended: "company.suspended",
  Reinstated: "company.reinstated",
} as const

const CURRENCY_BY_COUNTRY: Record<string, "usd" | "cad"> = {
  us: "usd",
  ca: "cad",
}

export const currencyForCountry = (country: string): "usd" | "cad" => {
  const currency = CURRENCY_BY_COUNTRY[String(country ?? "").toLowerCase()]
  if (!currency) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Wholesale is only available in the US and Canada (got "${country}")`,
    )
  }
  return currency
}

export type SalesChannelLike =
  | { metadata?: Record<string, unknown> | null }
  | null
  | undefined

export const isWholesaleChannel = (channel: SalesChannelLike): boolean =>
  channel?.metadata?.handle === WHOLESALE_CHANNEL_HANDLE

export const isWholesaleOrder = (
  order: { sales_channel?: SalesChannelLike } | null | undefined,
): boolean => isWholesaleChannel(order?.sales_channel)

/**
 * Keeps only retail orders. Used where an order list feeds a retail decision,
 * such as whether an order is the customer's first retail order.
 */
export const filterRetailOrders = <
  T extends { sales_channel?: SalesChannelLike },
>(
  orders: T[],
): T[] => orders.filter((order) => !isWholesaleOrder(order))

/**
 * Online quote acceptance is off in phase 1b: accepting a quote would turn the
 * draft order into an order with no payment. Phase 2 replaces the refusal in
 * customerAcceptQuoteWorkflow with a payment step (spec 6.6). Quotes must not
 * be exposed in the storefront before then.
 */
export const QUOTE_ACCEPTANCE_ENABLED = false
