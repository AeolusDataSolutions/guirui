import type { EmailEventPayload } from "../email/payload"
import { adminBaseUrl } from "./admin-url"
import { addressProperties, normalizeCountry, toMoney, wholesalePageUrl, type Address, type Fulfillment } from "./lifecycle-payloads"
import { parcelTracking } from "./tracking"
import { formatInquiryTypes } from "./wholesale"
import { WHOLESALE_SHIPPING } from "./wholesale-shipping"
import { formatOrderNumber } from "../modules/order-code/utils/format"

/**
 * Pure builders for the wholesale email events. Each sets a stable uniqueId
 * so a redelivered Medusa event cannot create a duplicate email event.
 * Links are built on the wholesale host only; a missing WHOLESALE_URL omits
 * the link instead of failing.
 */

export const DEFAULT_WHOLESALE_NOTIFY_EMAIL = "cafes@guiruimatcha.com"

export type CompanyInput = {
  id: string
  status?: string
  notes?: string | null
  name?: string | null
  business_type?: string | null
  inquiry_types?: string[] | null
  country?: string | null
  website_or_social?: string | null
  expected_monthly_volume?: string | null
}

export type ApplicantInput = {
  email: string
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
}

export type WholesaleOrderInput = {
  id: string
  display_id?: number | null
  order_code?: { code?: string | null } | null
  email?: string | null
  currency_code?: string | null
  total?: number | string | null
  subtotal?: number | string | null
  item_subtotal?: number | string | null
  shipping_total?: number | string | null
  tax_total?: number | string | null
  discount_total?: number | string | null
  shipping_address?: (Address & { company?: string | null }) | null
  customer?: { first_name?: string | null } | null
  items?:
    | ({
        id?: string | null
        product_title?: string | null
        title?: string | null
        variant_title?: string | null
        variant_sku?: string | null
        quantity: number | string
        unit_price?: number | string | null
      } | null | undefined)[]
    | null
}

const compact = <T extends Record<string, unknown>>(record: T): T =>
  Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined),
  ) as T

const fullName = (customer: ApplicantInput): string | undefined => {
  const name = [customer.first_name, customer.last_name]
    .filter((part): part is string => Boolean(part))
    .join(" ")
  return name || undefined
}

const countryOf = (company: CompanyInput): string =>
  normalizeCountry(company.country)

const profileOf = (customer: ApplicantInput) =>
  compact({
    email: customer.email,
    first_name: customer.first_name || undefined,
    last_name: customer.last_name || undefined,
  })

export function buildApplicationReceived(
  company: CompanyInput,
  customer: ApplicantInput,
): EmailEventPayload {
  return {
    metricName: "Wholesale Application Received",
    profile: profileOf(customer),
    properties: compact({
      CompanyId: company.id,
      CompanyName: company.name ?? undefined,
      BusinessType: company.business_type ?? undefined,
      InquiryTypes: formatInquiryTypes(company.inquiry_types),
      Country: company.country ?? undefined,
    }),
    uniqueId: `wholesale-application-received-${company.id}`,
  }
}

export function buildApplicationInternalNotice(
  company: CompanyInput,
  customer: ApplicantInput,
  notifyEmail: string,
): EmailEventPayload {
  const adminBase = adminBaseUrl()
  return {
    metricName: "Wholesale Application Internal Notice",
    profile: { email: notifyEmail },
    properties: compact({
      CompanyId: company.id,
      CompanyName: company.name ?? undefined,
      BusinessType: company.business_type ?? undefined,
      InquiryTypes: formatInquiryTypes(company.inquiry_types),
      Country: company.country ?? undefined,
      WebsiteOrSocial: company.website_or_social ?? undefined,
      ExpectedMonthlyVolume: company.expected_monthly_volume ?? undefined,
      ApplicantName: fullName(customer),
      ApplicantEmail: customer.email,
      ApplicantPhone: customer.phone ?? undefined,
      AdminURL: `${adminBase}/app/companies/${company.id}`,
    }),
    uniqueId: `wholesale-application-notice-${company.id}`,
  }
}

export function buildApplicationApproved(
  company: CompanyInput,
  customer: ApplicantInput,
): EmailEventPayload {
  return {
    metricName: "Wholesale Application Approved",
    profile: profileOf(customer),
    properties: compact({
      CompanyId: company.id,
      CompanyName: company.name ?? undefined,
      LoginURL: wholesalePageUrl("/account", countryOf(company), "LoginURL"),
    }),
    uniqueId: `wholesale-application-approved-${company.id}`,
  }
}

/**
 * The separate "complimentary sample box" email for a café that came through
 * its own outreach link (LEON-557). The code is applied to the café's cart by
 * itself; the email gives it as a fallback. Wording waits on owner approval.
 */
export function buildCafeOfferSampleBoxCode(
  company: CompanyInput,
  customer: ApplicantInput,
  offer: { promotion_code: string },
): EmailEventPayload {
  const country = countryOf(company)
  const shipping = WHOLESALE_SHIPPING.sampleOnly[country === "ca" ? "cad" : "usd"]
  return {
    metricName: "Cafe Offer Sample Box Code",
    profile: profileOf(customer),
    properties: compact({
      CompanyId: company.id,
      CompanyName: company.name ?? undefined,
      Country: country,
      Code: offer.promotion_code,
      ShippingAmount: shipping,
      Currency: country === "ca" ? "cad" : "usd",
      SampleBoxURL: wholesalePageUrl("/products/free-sample-box", country, "SampleBoxURL"),
    }),
    uniqueId: `cafe-offer-sample-box-code-${company.id}`,
  }
}

export function buildApplicationRejected(
  company: CompanyInput,
  customer: ApplicantInput,
  reason?: string,
): EmailEventPayload {
  return {
    metricName: "Wholesale Application Rejected",
    profile: profileOf(customer),
    properties: compact({
      CompanyId: company.id,
      CompanyName: company.name ?? undefined,
      Reason: reason || undefined,
      FaireURL: process.env.FAIRE_DIRECT_URL || undefined,
    }),
    uniqueId: `wholesale-application-rejected-${company.id}`,
  }
}

const shippingAddressOf = (order: WholesaleOrderInput) =>
  order.shipping_address
    ? compact({
        ...addressProperties(order.shipping_address),
        Company: order.shipping_address.company || undefined,
      })
    : undefined

const orderUrlOf = (order: WholesaleOrderInput) =>
  wholesalePageUrl(
    `/account/orders/details/${order.id}`,
    normalizeCountry(order.shipping_address?.country_code),
    "OrderURL",
  )

export function buildWholesaleOrderPlaced(
  order: WholesaleOrderInput,
  companyName: string,
): EmailEventPayload {
  const items = (order.items ?? []).flatMap((item) =>
    item
      ? [
          compact({
            ItemName: item.product_title || item.title || undefined,
            VariantName: item.variant_title || undefined,
            SKU: item.variant_sku || undefined,
            Quantity: Number(item.quantity) || 0,
            ItemPrice: toMoney(item.unit_price),
          }),
        ]
      : [],
  )
  const total = toMoney(order.total)
  return {
    metricName: "Wholesale Order Placed",
    profile: compact({
      email: order.email as string,
      first_name: order.customer?.first_name || undefined,
    }),
    properties: compact({
      OrderId: order.id,
      OrderNumber: formatOrderNumber(order),
      CompanyName: companyName,
      ShippingAddress: shippingAddressOf(order),
      Currency: order.currency_code ?? undefined,
      Subtotal: toMoney(order.item_subtotal ?? order.subtotal),
      ShippingTotal: toMoney(order.shipping_total),
      TaxTotal: toMoney(order.tax_total),
      DiscountTotal: toMoney(order.discount_total),
      Total: total,
      Items: items,
      AccountURL: wholesalePageUrl(
        "/account/orders",
        normalizeCountry(order.shipping_address?.country_code),
        "AccountURL",
      ),
      OrderURL: orderUrlOf(order),
    }),
    value: total,
    uniqueId: `wholesale-order-placed-${order.id}`,
  }
}

/** What is in this parcel: a split order ships only some of each line. */
function shippedItems(order: WholesaleOrderInput, fulfillment: Fulfillment) {
  const packed = (fulfillment.items ?? []).filter((item) => item != null)
  return (order.items ?? []).flatMap((item) => {
    if (!item) return []
    const match = packed.find((entry) => entry.line_item_id === item.id)
    if (packed.length > 0 && !match) return []
    const ordered = Number(item.quantity) || 0
    // A kit's parcel counts its parts, so never show more than was ordered.
    const quantity = match ? Math.min(Number(match.quantity) || ordered, ordered) : ordered
    return [
      compact({
        ItemName: item.product_title || item.title || undefined,
        VariantName: item.variant_title || undefined,
        SKU: item.variant_sku || undefined,
        Quantity: quantity,
      }),
    ]
  })
}

/** What the shipped and delivered emails share. */
function parcelEvent(
  metricName: string,
  order: WholesaleOrderInput,
  fulfillment: Fulfillment,
  companyName: string | null | undefined,
): Pick<EmailEventPayload, "metricName" | "profile" | "properties"> {
  return {
    metricName,
    profile: compact({
      email: order.email as string,
      first_name: order.customer?.first_name || undefined,
    }),
    properties: compact({
      OrderId: order.id,
      OrderNumber: formatOrderNumber(order),
      CompanyName: companyName || undefined,
      Currency: order.currency_code ?? undefined,
      FulfillmentId: fulfillment.id,
      ShippingAddress: shippingAddressOf(order),
      Items: shippedItems(order, fulfillment),
      OrderURL: orderUrlOf(order),
    }),
  }
}

export function buildWholesaleOrderShipped(
  order: WholesaleOrderInput,
  fulfillment: Fulfillment,
  companyName?: string | null,
): EmailEventPayload {
  const tracking = parcelTracking(fulfillment.labels)
  const event = parcelEvent("Wholesale Order Shipped", order, fulfillment, companyName)
  return {
    ...event,
    properties: { ...event.properties, Tracking: tracking },
    uniqueId: `wholesale-shipped-${fulfillment.id}`,
  }
}

export function buildWholesaleOrderDelivered(
  order: WholesaleOrderInput,
  fulfillment: Fulfillment,
  companyName?: string | null,
): EmailEventPayload {
  return {
    ...parcelEvent("Wholesale Order Delivered", order, fulfillment, companyName),
    uniqueId: `wholesale-delivered-${fulfillment.id}`,
  }
}

export type BulkQuoteRequestInput = {
  requestId: string
  productTitle: string
  variantSku?: string | null
  quantity: number
  orderType: "one_time" | "recurring"
  cadence?: "monthly" | "bimonthly" | "quarterly" | null
  timeline: "within_2_weeks" | "one_to_two_months" | "planning_ahead"
  currencyCode?: string | null
  notes?: string | null
}

const ORDER_TYPE_LABELS: Record<BulkQuoteRequestInput["orderType"], string> = {
  one_time: "One-time order",
  recurring: "Recurring order",
}

const CADENCE_LABELS: Record<NonNullable<BulkQuoteRequestInput["cadence"]>, string> = {
  monthly: "Monthly",
  bimonthly: "Every 2 months",
  quarterly: "Quarterly",
}

const TIMELINE_LABELS: Record<BulkQuoteRequestInput["timeline"], string> = {
  within_2_weeks: "Within 2 weeks",
  one_to_two_months: "1–2 months",
  planning_ahead: "Planning ahead",
}

export function buildBulkQuoteInternalNotice(
  company: CompanyInput,
  customer: ApplicantInput,
  quote: BulkQuoteRequestInput,
  notifyEmail: string,
): EmailEventPayload {
  const adminBase = adminBaseUrl()
  const orderTypeLabel =
    quote.orderType === "recurring" && quote.cadence
      ? `${ORDER_TYPE_LABELS.recurring} (${CADENCE_LABELS[quote.cadence]})`
      : ORDER_TYPE_LABELS[quote.orderType]

  return {
    metricName: "Wholesale Bulk Quote Request",
    profile: { email: notifyEmail },
    properties: compact({
      CompanyId: company.id,
      CompanyName: company.name ?? undefined,
      Country: company.country ?? undefined,
      BuyerName: fullName(customer),
      BuyerEmail: customer.email,
      BuyerPhone: customer.phone ?? undefined,
      ProductTitle: quote.productTitle,
      VariantSku: quote.variantSku || undefined,
      Quantity: `${quote.quantity} kg`,
      Currency: quote.currencyCode?.toUpperCase() || undefined,
      OrderType: orderTypeLabel,
      Timeline: TIMELINE_LABELS[quote.timeline],
      Notes: quote.notes || undefined,
      AdminURL: `${adminBase}/app/companies/${company.id}`,
    }),
    uniqueId: `wholesale-bulk-quote-${company.id}-${quote.requestId}`,
  }
}
