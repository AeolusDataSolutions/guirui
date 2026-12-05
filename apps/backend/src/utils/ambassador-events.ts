import type { EmailEventPayload } from "../email/payload"
import { adminBaseUrl } from "./admin-url"
import {
  ambassadorJoinUrl,
  ambassadorStatusRequestUrl,
  ambassadorStatusUrl,
  signAmbassadorInviteLink,
  signAmbassadorStatusLink,
} from "./ambassador-links"

/**
 * Event names and pure email payload builders for ambassador application
 * decisions and welcome messages. Stable uniqueIds keep retried deliveries
 * idempotent.
 */
export const AmbassadorEvents = {
  ApplicationInvited: "ambassador_application.invited",
  ApplicationDeclined: "ambassador_application.declined",
  Created: "ambassador.created",
  Onboarded: "ambassador.onboarded",
  StatusLinkRequested: "ambassador.status_link_requested",
} as const

export type AmbassadorApplicationEmailInput = {
  id: string
  name: string
  email: string
  country?: string | null
}

export type AmbassadorWelcomeInput = {
  id: string
  name: string
  email: string
  country?: string | null
  code: string
  payout_email?: string | null
}

const compact = <T extends Record<string, unknown>>(record: T): T =>
  Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  ) as T

const firstNameOf = (name?: string | null): string | undefined =>
  name?.trim().split(/\s+/)[0] || undefined

const storefrontBase = (): string | undefined => {
  const raw = process.env.STOREFRONT_URL?.trim()
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined
  return raw.replace(/\/+$/, "")
}

const countryPath = (country?: string | null): "us" | "ca" =>
  country?.trim().toUpperCase() === "CA" ? "ca" : "us"

const payoutMethodLabel = (country?: string | null): string =>
  country?.trim().toUpperCase() === "CA" ? "Interac e-Transfer" : "PayPal"

/** Builds the Email 2a invitation payload sent when an application is marked invited. */
export function buildAmbassadorApplicationInvited(
  application: AmbassadorApplicationEmailInput,
): EmailEventPayload {
  const base = storefrontBase()
  let onboardingUrl: string | undefined
  try {
    const token = signAmbassadorInviteLink({
      applicationId: application.id,
      email: application.email,
    })
    onboardingUrl = ambassadorJoinUrl(token, application.country)
  } catch {
    onboardingUrl = undefined
  }
  return {
    metricName: "Ambassador Application Invited",
    profile: compact({ email: application.email, first_name: firstNameOf(application.name) }),
    properties: compact({
      Country: application.country,
      OverviewURL: base ? `${base}/${countryPath(application.country)}/ambassadors` : undefined,
      OnboardingURL: onboardingUrl,
      PayoutMethod: payoutMethodLabel(application.country),
    }),
    uniqueId: `ambassador-application-invited-${application.id}`,
  }
}

/** Builds the staff notice sent when an ambassador finishes self-service setup. */
export function buildAmbassadorOnboardedNotice(
  ambassador: {
    id: string
    name: string
    email: string
    country?: string | null
    code: string
    payout_email?: string | null
    notes?: string | null
  },
  notifyEmail: string,
): EmailEventPayload {
  return {
    metricName: "Ambassador Onboarded",
    profile: { email: notifyEmail },
    properties: compact({
      Name: ambassador.name,
      Email: ambassador.email,
      Country: ambassador.country,
      Code: ambassador.code,
      PayoutEmail: ambassador.payout_email || ambassador.email,
      Notes: ambassador.notes,
      AdminURL: `${adminBaseUrl()}/app/ambassadors`,
    }),
    uniqueId: `ambassador-onboarded-${ambassador.id}`,
  }
}

/** Builds the Email 2b decline payload sent when an application is marked declined. */
export function buildAmbassadorApplicationDeclined(
  application: AmbassadorApplicationEmailInput,
): EmailEventPayload {
  return {
    metricName: "Ambassador Application Declined",
    profile: compact({ email: application.email, first_name: firstNameOf(application.name) }),
    properties: {},
    uniqueId: `ambassador-application-declined-${application.id}`,
  }
}

/** Builds the Email 3 welcome payload sent when an ambassador and code are created. */
export function buildAmbassadorWelcome(
  ambassador: AmbassadorWelcomeInput,
): EmailEventPayload {
  const isCa = ambassador.country?.trim().toUpperCase() === "CA"
  const primaryPath = isCa ? "ca" : "us"
  const secondaryPath = isCa ? "us" : "ca"
  const base = storefrontBase()
  const encodedCode = encodeURIComponent(ambassador.code)
  let statusUrl: string | undefined
  try {
    statusUrl = ambassadorStatusRequestUrl(ambassador.country)
  } catch {
    statusUrl = undefined
  }

  return {
    metricName: "Ambassador Welcome",
    profile: compact({ email: ambassador.email, first_name: firstNameOf(ambassador.name) }),
    properties: compact({
      Code: ambassador.code,
      Country: isCa ? "CA" : "US",
      PrimaryLink: base ? `${base}/${primaryPath}?ref=${encodedCode}` : undefined,
      SecondaryLink: base ? `${base}/${secondaryPath}?ref=${encodedCode}` : undefined,
      SecondaryCountryLabel: isCa ? "US" : "Canadian",
      StatusURL: statusUrl,
      PayoutMethod: isCa ? "Interac e-Transfer" : "PayPal",
      PayoutThreshold: isCa ? "C$35" : "US$25",
      PayoutEmail: ambassador.payout_email || ambassador.email,
    }),
    uniqueId: `ambassador-welcome-${ambassador.id}`,
  }
}

/** Builds the 24-hour magic-link status email payload for an ambassador. */
export function buildAmbassadorStatusLink(
  ambassador: { id: string; name: string; email: string; country?: string | null },
  requestId: string,
): EmailEventPayload {
  let statusUrl: string | undefined
  try {
    const token = signAmbassadorStatusLink({
      ambassadorId: ambassador.id,
      email: ambassador.email,
    })
    statusUrl = ambassadorStatusUrl(token, ambassador.country)
  } catch {
    statusUrl = undefined
  }

  return {
    metricName: "Ambassador Status Link",
    profile: compact({ email: ambassador.email, first_name: firstNameOf(ambassador.name) }),
    properties: compact({ StatusURL: statusUrl }),
    uniqueId: `ambassador-status-link-${ambassador.id}-${requestId}`,
  }
}
