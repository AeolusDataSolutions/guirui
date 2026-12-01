"use server"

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
