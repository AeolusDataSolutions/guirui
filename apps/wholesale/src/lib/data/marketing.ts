"use client"

import { sdk } from "@/lib/config"

export type FormState =
  | { status: "idle" }
  | { status: "success"; email?: string }
  | { status: "error"; message: string }

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const msg = String((error as { message: unknown }).message)
    if (msg) return msg
  }
  return "Something went wrong. Please try again."
}

/** Wholesale sample & pricing inquiry from /samples, delivered to Klaviyo for the wholesale team. */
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
