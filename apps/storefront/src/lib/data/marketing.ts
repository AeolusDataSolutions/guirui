"use server"

import { brand } from "@lib/brand"
import { sdk } from "@lib/config"

export type FormState = {
  status: "idle" | "success" | "error"
  message?: string
  email?: string
}

const errorMessage = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Please try again."

/** Newsletter signup; the backend subscribes the email to the Klaviyo list. */
export async function subscribeNewsletter(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim()
  const source = String(formData.get("source") ?? "Website")

  if (!email) {
    return { status: "error", message: "Please enter your email." }
  }

  const properties: Record<string, string> = {}
  for (const [key, value] of Array.from(formData.entries())) {
    if (key.startsWith("prop_") && typeof value === "string" && value) {
      properties[key.slice(5)] = value
    }
  }

  try {
    await sdk.client.fetch("/store/newsletter", {
      method: "POST",
      body: {
        email,
        source,
        ...(Object.keys(properties).length ? { properties } : {}),
      },
    })
    return { status: "success", email }
  } catch (error) {
    return { status: "error", message: errorMessage(error) }
  }
}

/** Wholesale inquiry from /cafes/samples, delivered to Klaviyo for the wholesale team. */
export async function submitCafeInquiry(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const get = (key: string) => String(formData.get(key) ?? "").trim()

  try {
    await sdk.client.fetch("/store/cafe-inquiry", {
      method: "POST",
      body: {
        email: get("email"),
        name: get("name"),
        business_name: get("business_name"),
        city: get("city") || undefined,
        country: get("country") || "US",
        monthly_volume: get("monthly_volume") || "unsure",
        grades_of_interest: formData.getAll("grades").map(String),
        message: get("message") || undefined,
        marketing_consent: formData.get("marketing_consent") === "on",
      },
    })
    return { status: "success", email: get("email") }
  } catch (error) {
    return { status: "error", message: errorMessage(error) }
  }
}

/**
 * Partnership inquiry from /partners, stored in Medusa for the team to read in
 * Admin -> Partnerships. There is no marketing consent here, so the sender is
 * never added to a list.
 */
export async function submitPartnershipInquiry(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const get = (key: string) => String(formData.get(key) ?? "").trim()

  try {
    await sdk.client.fetch("/store/partnership-inquiry", {
      method: "POST",
      body: {
        name: get("name"),
        email: get("email"),
        organization: get("organization"),
        partnership_types: formData.getAll("partnership_types").map(String),
        country: get("country") || "US",
        city: get("city") || undefined,
        website_or_social: get("website_or_social") || undefined,
        audience_reach: get("audience_reach") || "not-sure",
        timeline: get("timeline") || undefined,
        message: get("message") || undefined,
        company_website: get("company_website") || undefined,
      },
    })
    return { status: "success", email: get("email") }
  } catch {
    // The form checks the fields first, so a failure here is the server's
    // fault. Its raw text ("Not Found", a schema message) would only confuse.
    return {
      status: "error",
      message: `We could not send your note just now. Please try again, or write to ${brand.email}.`,
    }
  }
}

/**
 * "Ask to join" request from /ambassadors, stored in Medusa for the team to
 * read in the admin. There is no marketing consent here, so the applicant is
 * never added to a list.
 */
export async function submitAmbassadorApplication(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const get = (key: string) => String(formData.get(key) ?? "").trim()

  try {
    await sdk.client.fetch("/store/ambassador-application", {
      method: "POST",
      body: {
        name: get("name"),
        email: get("email"),
        country: get("country"),
        where_you_share: get("where_you_share"),
        message: get("message") || undefined,
        company_website: get("company_website") || undefined,
      },
    })
    return { status: "success", email: get("email") }
  } catch {
    // The form checks the fields first, so a failure here is the server's
    // fault. Its raw text ("Not Found", a schema message) would only confuse.
    return {
      status: "error",
      message: `We could not send your request just now. Please try again, or write to ${brand.email}.`,
    }
  }
}
