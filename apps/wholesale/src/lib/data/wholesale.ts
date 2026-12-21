"use server"

import { sdk } from "@/lib/config"
import { validateApplication } from "@/lib/util/application-input"
import { companyAccess } from "@/lib/util/company-status"
import {
  resolveInviteState,
  type InviteLookup,
} from "@/lib/util/wholesale-invite"
import { FetchError } from "@medusajs/js-sdk"
import { redirect } from "next/navigation"
import { getAuthHeaders, getLandingAttribution, setAuthToken } from "./cookies"
import { retrieveCustomer, revalidateAccountSession } from "./customer"

export type ApplicationState =
  | { errors: Record<string, string> }
  | {
      message:
        | "signInFirst"
        | "signInFirstInvited"
        | "submitFailed"
        | "invalidSubmission"
        | "received"
    }
  | null

export async function lookupWholesaleInvite(
  token: string
): Promise<InviteLookup> {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return { status: "invalid" }
  try {
    const { email } = await sdk.client.fetch<{ email: string }>(
      `/store/wholesale/invites/${token}`,
      { cache: "no-store" }
    )
    return { status: "valid", email }
  } catch (error) {
    const expired = error instanceof FetchError && error.status === 410
    return { status: expired ? "expired" : "invalid" }
  }
}

export type CafeOfferPrefill = {
  country: "us" | "ca"
  business_name: string
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  website_or_social: string | null
}

const CAFE_OFFER_TOKEN = /^[A-Za-z0-9_-]{16}$/

/**
 * The business details behind a café's own outreach link, or null when the
 * link is unknown, expired or already used (the form then works as usual).
 */
export async function lookupCafeOffer(
  token: string
): Promise<CafeOfferPrefill | null> {
  if (!CAFE_OFFER_TOKEN.test(token)) return null
  try {
    const { offer } = await sdk.client.fetch<{ offer: CafeOfferPrefill }>(
      `/store/wholesale/offers/${token}`,
      { cache: "no-store" }
    )
    return offer
  } catch {
    return null
  }
}

async function registerApplicant(email: string, password: string) {
  try {
    return await sdk.auth.register("customer", "emailpass", { email, password })
  } catch (error) {
    if (
      !(error instanceof FetchError) ||
      ![400, 401, 409].includes(error.status ?? 0)
    ) {
      throw error
    }

    // A previous attempt may have registered the identity before the application failed.
    const token = await sdk.auth
      .login("customer", "emailpass", { email, password })
      .catch(() => null)
    if (typeof token !== "string") return null

    try {
      await sdk.store.customer.retrieve(
        {},
        { authorization: `Bearer ${token}` }
      )
      return null
    } catch (lookupError) {
      if (lookupError instanceof FetchError && lookupError.status === 401)
        return token
      throw lookupError
    }
  }
}

export async function submitApplication(
  countryCode: string,
  _previous: ApplicationState,
  formData: FormData
): Promise<ApplicationState> {
  const customer = await retrieveCustomer()
  const pageCountry = countryCode === "ca" ? "ca" : "us"
  if (customer && companyAccess(customer) !== "no_company") {
    redirect(`/${pageCountry}/account`)
  }

  const submittedEmail = customer?.email ?? formData.get("email")
  const rawInvite = formData.get("invite")
  const invite = typeof rawInvite === "string" && rawInvite ? rawInvite : null
  const invited =
    invite !== null &&
    resolveInviteState(
      await lookupWholesaleInvite(invite),
      String(submittedEmail ?? "")
    ).status === "invited"
  const rawOffer = formData.get("offer")
  const offer =
    typeof rawOffer === "string" && CAFE_OFFER_TOKEN.test(rawOffer)
      ? rawOffer
      : null

  const result = validateApplication(
    {
      ...Object.fromEntries(formData),
      inquiry_types: formData.getAll("inquiry_types"),
      email: submittedEmail,
    },
    // A café's offer link may pre-approve, so it asks for the same fields.
    { invited: invited || offer !== null }
  )
  if (!result.ok) return { errors: result.errors }

  const {
    email,
    first_name,
    last_name,
    phone,
    company_phone,
    resale_certificate,
    ...company
  } = result.value
  const password = formData.get("password")
  if (
    !customer &&
    (typeof password !== "string" || password.trim().length < 8)
  ) {
    return { errors: { password: "password" } }
  }

  let headers = await getAuthHeaders()
  let appliedCountry: string = company.country
  try {
    if (!customer) {
      const token = await registerApplicant(email, String(password))
      if (!token) {
        return { message: invited ? "signInFirstInvited" : "signInFirst" }
      }
      headers = { authorization: `Bearer ${token}` }
    }

    const attribution = await getLandingAttribution()
    const response = await sdk.client.fetch<{ company: { country?: string } }>(
      "/store/wholesale/applications",
      {
        method: "POST",
        cache: "no-store",
        headers,
        body: {
          customer: { email, first_name, last_name, phone },
          company: { ...company, phone: company_phone },
          resale_certificate: resale_certificate
            ? {
                filename: resale_certificate.name,
                mime_type: resale_certificate.type,
                content_base64: Buffer.from(
                  await resale_certificate.arrayBuffer()
                ).toString("base64"),
              }
            : undefined,
          ...(attribution ? { attribution } : {}),
          // The backend checks it again and ignores one it cannot use.
          ...(invite ? { invite } : {}),
          ...(offer ? { offer } : {}),
        },
      }
    )
    appliedCountry = response.company.country ?? appliedCountry
  } catch (error) {
    if (error instanceof FetchError && error.status === 400)
      return { message: "invalidSubmission" }
    return { message: "submitFailed" }
  }

  if (!customer) {
    const loginToken = await sdk.auth
      .login("customer", "emailpass", {
        email,
        password: String(password),
      })
      .catch(() => null)
    if (typeof loginToken !== "string") return { message: "received" }
    await setAuthToken(loginToken)
  }

  await revalidateAccountSession()
  const country = appliedCountry === "ca" ? "ca" : "us"
  redirect(`/${country}/account?application=received`)
}
