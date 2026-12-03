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

/** Wholesale inquiry from /cafes/samples, delivered to the wholesale team. */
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
