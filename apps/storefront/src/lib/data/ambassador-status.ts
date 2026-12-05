"use server"

import { brand } from "@lib/brand"

export type AmbassadorStatusCurrency = {
  currency_code: string
  eligible_order_count: number
  pending_order_count: number
  pending_commission: number
  lifetime_commission: number
  total_paid: number
  balance: number
  threshold: number
  meets_threshold: boolean
  payout_due: number
}

export type AmbassadorStatusPayout = {
  id: string
  period: string
  amount: number
  currency_code: string
  reference: string | null
  paid_at: string
}

export type AmbassadorStatusData = {
  ambassador: {
    name: string
    email: string
    country: "US" | "CA"
    code: string
    status: "active" | "ended"
    payout_method: string
    payout_to: string
    share_links: { country: "US" | "CA"; url: string }[]
  }
  as_of: string
  currencies: AmbassadorStatusCurrency[]
  payouts: AmbassadorStatusPayout[]
}

export type AmbassadorStatusFailure = "expired" | "invalid" | "unavailable"

export type AmbassadorStatusResolution =
  | { ok: true; data: AmbassadorStatusData }
  | { ok: false; reason: AmbassadorStatusFailure }

export type StatusRequestFormState = {
  status: "idle" | "success" | "error"
  message?: string
}

const backendBaseUrl = () =>
  (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")

const storeHeaders = (): Record<string, string> => {
  const key = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  return key
    ? { "Content-Type": "application/json", "x-publishable-api-key": key }
    : { "Content-Type": "application/json" }
}

/** Requests a 24-hour magic link to view ambassador referrals and payouts. */
export async function requestAmbassadorStatusLink(
  _prev: StatusRequestFormState,
  formData: FormData
): Promise<StatusRequestFormState> {
  const get = (key: string) => String(formData.get(key) ?? "").trim()
  const email = get("email")

  if (!email) {
    return { status: "error", message: "Please enter your email address." }
  }

  try {
    const response = await fetch(`${backendBaseUrl()}/store/ambassador-status/request`, {
      method: "POST",
      headers: storeHeaders(),
      body: JSON.stringify({
        email,
        company_website: get("company_website") || undefined,
      }),
      cache: "no-store",
    })

    if (!response.ok) {
      return {
        status: "error",
        message: `We could not send your link just now. Please try again, or write to ${brand.email}.`,
      }
    }

    return { status: "success" }
  } catch {
    return {
      status: "error",
      message: `We could not send your link just now. Please try again, or write to ${brand.email}.`,
    }
  }
}

/** Resolves a 24-hour magic-link status token against Medusa. */
export async function resolveAmbassadorStatus(
  token: string
): Promise<AmbassadorStatusResolution> {
  if (!token || !token.trim()) {
    return { ok: false, reason: "invalid" }
  }

  try {
    const response = await fetch(
      `${backendBaseUrl()}/store/ambassador-status/${encodeURIComponent(token)}`,
      {
        headers: storeHeaders(),
        cache: "no-store",
      }
    )

    if (response.status === 410) {
      return { ok: false, reason: "expired" }
    }
    if (response.status === 400 || response.status === 404) {
      return { ok: false, reason: "invalid" }
    }
    if (!response.ok) {
      return { ok: false, reason: "unavailable" }
    }

    const data = (await response.json()) as AmbassadorStatusData
    return { ok: true, data }
  } catch {
    return { ok: false, reason: "unavailable" }
  }
}
