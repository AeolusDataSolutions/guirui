import type { EmailEventPayload } from "../email/payload"
import { adminBaseUrl } from "./admin-url"
import { normalizeCountry, wholesalePageUrl } from "./lifecycle-payloads"
import { formatInquiryTypes } from "./wholesale"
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
  shipping_address?: { country_code?: string | null } | null
  items?:
    | ({
        product_title?: string | null
        title?: string | null
        variant_sku?: string | null
        quantity: number | string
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

export function buildWholesaleOrderPlaced(
  order: WholesaleOrderInput,
  companyName: string,
): EmailEventPayload {
  const items = (order.items ?? []).flatMap((item) =>
    item
      ? [
          compact({
            ItemName: item.product_title || item.title || undefined,
            SKU: item.variant_sku || undefined,
            Quantity: Number(item.quantity) || 0,
          }),
        ]
      : [],
  )
  const total =
    order.total === null || order.total === undefined || order.total === ""
      ? undefined
      : Number(order.total)
  return {
    metricName: "Wholesale Order Placed",
    profile: { email: order.email as string },
    properties: compact({
      OrderId: order.id,
      OrderNumber: formatOrderNumber(order),
      CompanyName: companyName,
      Currency: order.currency_code ?? undefined,
      Total: Number.isFinite(total) ? total : undefined,
      Items: items,
      AccountURL: wholesalePageUrl(
        "/account/orders",
        normalizeCountry(order.shipping_address?.country_code),
        "AccountURL",
      ),
    }),
    value: Number.isFinite(total) ? total : undefined,
    uniqueId: `wholesale-order-placed-${order.id}`,
  }
}
