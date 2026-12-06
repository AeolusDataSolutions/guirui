"use server"

import { brand } from "@lib/brand"

export type AmbassadorInviteCompleted = {
  code: string
  payout_email: string | null
  payout_to: string
  share_links: { country: "US" | "CA"; url: string }[]
}

export type AmbassadorInviteData =
  | {
      status: "ready"
      application: { name: string; email: string; country: "US" | "CA" }
      suggested_code: string
      payout_method: string
      payout_threshold: string
    }
  | {
      status: "completed"
      application: { name: string; email: string; country: "US" | "CA" }
      ambassador: AmbassadorInviteCompleted
    }

export type AmbassadorInviteFailure = "expired" | "invalid" | "unavailable"

export type AmbassadorInviteResolution =
  | { ok: true; data: AmbassadorInviteData }
  | { ok: false; reason: AmbassadorInviteFailure }

export type OnboardingFormState = {
  status: "idle" | "success" | "error"
  ambassador?: AmbassadorInviteCompleted
  codeError?: string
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

/** Resolves a signed ambassador onboarding token against Medusa. */
export async function resolveAmbassadorInvite(
  token: string
): Promise<AmbassadorInviteResolution> {
  if (!token || !token.trim()) {
    return { ok: false, reason: "invalid" }
  }

  try {
    const response = await fetch(
      `${backendBaseUrl()}/store/ambassador-invites/${encodeURIComponent(token)}`,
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

    const data = (await response.json()) as AmbassadorInviteData
    return { ok: true, data }
  } catch {
    return { ok: false, reason: "unavailable" }
  }
}

/** Completes self-service ambassador onboarding and activates the referral code. */
export async function completeAmbassadorOnboarding(
  token: string,
  _prev: OnboardingFormState,
  formData: FormData
): Promise<OnboardingFormState> {
  const get = (key: string) => String(formData.get(key) ?? "").trim()

  const code = get("code").replace(/\s+/g, "").toUpperCase()
  const payoutEmail = get("payout_email")
  const termsAccepted = formData.get("terms_accepted") === "on"

  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) {
    return {
      status: "error",
      codeError:
        "Code must be 3 to 32 characters: letters, digits, _ or -, starting with a letter or digit.",
    }
  }

  if (!termsAccepted) {
    return {
      status: "error",
      message: "Please accept the ambassador pilot terms to continue.",
    }
  }

  const shippingAddress = {
    first_name: get("shipping_address.first_name"),
    last_name: get("shipping_address.last_name"),
    address_1: get("shipping_address.address_1"),
    address_2: get("shipping_address.address_2") || undefined,
    city: get("shipping_address.city"),
    province: get("shipping_address.province"),
    postal_code: get("shipping_address.postal_code"),
    country_code: (get("shipping_address.country_code") || "us").toLowerCase(),
  }

  if (
    !shippingAddress.first_name ||
    !shippingAddress.last_name ||
    !shippingAddress.address_1 ||
    !shippingAddress.city ||
    !shippingAddress.province ||
    !shippingAddress.postal_code
  ) {
    return {
      status: "error",
      message: "Please enter your full shipping address for your starter tin.",
    }
  }

  try {
    const response = await fetch(
      `${backendBaseUrl()}/store/ambassador-invites/${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: storeHeaders(),
        body: JSON.stringify({
          code,
          payout_email: payoutEmail || undefined,
          shipping_address: shippingAddress,
          terms_accepted: true,
        }),
        cache: "no-store",
      }
    )

    const body = (await response.json().catch(() => ({}))) as {
      type?: string
      message?: string
      ambassador?: AmbassadorInviteCompleted
    }

    if (response.status === 409 || body.type === "code_taken") {
      return {
        status: "error",
        codeError: body.message || "That code is already taken. Try another one.",
      }
    }

    if (response.status === 410) {
      return {
        status: "error",
        message: `This onboarding link has expired. Email ${brand.email} for a fresh one.`,
      }
    }

    if (!response.ok || !body.ambassador) {
      return {
        status: "error",
        message:
          body.message ||
          `We could not complete your setup just now. Please try again, or write to ${brand.email}.`,
      }
    }

    return {
      status: "success",
      ambassador: body.ambassador,
    }
  } catch {
    return {
      status: "error",
      message: `We could not complete your setup just now. Please try again, or write to ${brand.email}.`,
    }
  }
}
