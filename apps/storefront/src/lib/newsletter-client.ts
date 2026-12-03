import type { FormState } from "./data/marketing"

const unavailable = "Newsletter signup is temporarily unavailable. Please try again."

export async function subscribeNewsletter(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim()
  if (!email) return { status: "error", message: "Please enter your email." }

  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (!publishableKey) return { status: "error", message: unavailable }

  try {
    const backend = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
    // Call from the browser so Medusa can rate-limit each visitor rather than
    // grouping everyone behind the storefront server's address.
    const response = await fetch(new URL("/store/newsletter", backend), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-publishable-api-key": publishableKey,
      },
      credentials: "omit",
      body: JSON.stringify({ email }),
    })
    if (response.status === 429) {
      return { status: "error", message: "Too many newsletter signups. Please try again later." }
    }
    if (response.status === 202 && (await response.json())?.accepted === true) {
      return { status: "success" }
    }
  } catch {
    // The same message covers malformed responses and unavailable upstreams.
  }
  return { status: "error", message: unavailable }
}
