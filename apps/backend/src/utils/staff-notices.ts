import type { EmailEventPayload } from "../email/payload"
import { adminBaseUrl } from "./admin-url"

/** Brand inbox used when no notify address is configured. */
export const DEFAULT_STAFF_NOTIFY_EMAIL = "hello@guiruimatcha.com"

export const PARTNERSHIP_INQUIRY_SUBMITTED = "partnership_inquiry.submitted"
export const AMBASSADOR_APPLICATION_SUBMITTED = "ambassador_application.submitted"

export const partnershipNotifyEmail = (): string =>
  process.env.PARTNERSHIP_NOTIFY_EMAIL || DEFAULT_STAFF_NOTIFY_EMAIL

export const ambassadorNotifyEmail = (): string =>
  process.env.AMBASSADOR_NOTIFY_EMAIL || DEFAULT_STAFF_NOTIFY_EMAIL

const compact = <T extends Record<string, unknown>>(record: T): T =>
  Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  ) as T

export type PartnershipInquiryRecord = {
  id: string
  name: string
  email: string
  organization: string
  partnership_types?: unknown
  country?: string | null
  city?: string | null
  website_or_social?: string | null
  audience_reach?: string | null
  timeline?: string | null
  message?: string | null
}

export type AmbassadorApplicationRecord = {
  id: string
  name: string
  email: string
  country?: string | null
  where_you_share?: string | null
  message?: string | null
}

const firstNameOf = (name?: string | null): string | undefined =>
  name?.trim().split(/\s+/)[0] || undefined

const formatPartnershipTypes = (partnershipTypes?: unknown): string | undefined =>
  Array.isArray(partnershipTypes)
    ? partnershipTypes.filter((t): t is string => typeof t === "string").join(", ")
    : undefined

export function buildPartnershipInquiryNotice(
  inquiry: PartnershipInquiryRecord,
  notifyEmail: string,
): EmailEventPayload {
  const types = formatPartnershipTypes(inquiry.partnership_types)
  return {
    metricName: "Partnership Inquiry",
    profile: { email: notifyEmail },
    properties: compact({
      Organization: inquiry.organization,
      Name: inquiry.name,
      Email: inquiry.email,
      Types: types,
      Country: inquiry.country,
      City: inquiry.city,
      WebsiteOrSocial: inquiry.website_or_social,
      AudienceReach: inquiry.audience_reach,
      Timeline: inquiry.timeline,
      Message: inquiry.message,
      AdminURL: `${adminBaseUrl()}/app/partnerships`,
    }),
    uniqueId: `partnership-inquiry-${inquiry.id}`,
  }
}

/** Confirms receipt to the person who sent the partnership inquiry. */
export function buildPartnershipInquiryConfirmation(
  inquiry: PartnershipInquiryRecord,
): EmailEventPayload {
  return {
    metricName: "Partnership Inquiry Received",
    profile: compact({ email: inquiry.email, first_name: firstNameOf(inquiry.name) }),
    properties: compact({
      Organization: inquiry.organization,
      Name: inquiry.name,
      Types: formatPartnershipTypes(inquiry.partnership_types),
      Country: inquiry.country,
    }),
    uniqueId: `partnership-inquiry-received-${inquiry.id}`,
  }
}

/** Confirms receipt to the person who applied to the ambassador program. */
export function buildAmbassadorApplicationConfirmation(
  application: AmbassadorApplicationRecord,
): EmailEventPayload {
  return {
    metricName: "Ambassador Application Received",
    profile: compact({ email: application.email, first_name: firstNameOf(application.name) }),
    properties: compact({
      Name: application.name,
      Country: application.country,
      WhereYouShare: application.where_you_share,
    }),
    uniqueId: `ambassador-application-received-${application.id}`,
  }
}

export function buildAmbassadorApplicationNotice(
  application: AmbassadorApplicationRecord,
  notifyEmail: string,
): EmailEventPayload {
  return {
    metricName: "Ambassador Application",
    profile: { email: notifyEmail },
    properties: compact({
      Name: application.name,
      Email: application.email,
      Country: application.country,
      WhereYouShare: application.where_you_share,
      Message: application.message,
      AdminURL: `${adminBaseUrl()}/app/ambassadors`,
    }),
    uniqueId: `ambassador-application-${application.id}`,
  }
}
