const safeCodes = new Set([
  "invalid_data",
  "not_allowed",
  "not_found",
  "unauthorized",
  "duplicate_error",
  "insufficient_inventory",
  "payment_authorization_error",
  "payment_requires_more",
  "invalid_request_error",
  "api_error",
  "api_connection_error",
  "authentication_error",
  "rate_limit_error",
  "card_error",
  "validation_error",
])

// Never log the error itself. Even message, URL and request IDs can contain
// customer data. Generate our own support reference instead of trusting headers.
export function logCommerceFailure(
  operation: "medusa" | "confirmPayment" | "cart" | "productOptions" | "sitemap" | "orderHelp",
  error: unknown
) {
  const failure = error as {
    response?: { status?: unknown; data?: { type?: unknown } }
    status?: unknown
    code?: unknown
    type?: unknown
  } | null
  const rawStatus = failure?.response?.status ?? failure?.status
  const status = typeof rawStatus === "number" && Number.isInteger(rawStatus) &&
    rawStatus >= 400 && rawStatus <= 599 ? rawStatus : undefined
  const code = [failure?.response?.data?.type, failure?.code, failure?.type]
    .find((value): value is string => typeof value === "string" && safeCodes.has(value))
  const correlationId = globalThis.crypto?.randomUUID?.()
  console.error("Commerce request failed", { operation, status, code, correlationId })
  return { status, correlationId }
}

export default function medusaError(error: unknown): never {
  const { status, correlationId } = logCommerceFailure("medusa", error)
  // Cart completion uses these two known refusals to guide shoppers. Rebuild
  // the exact messages from a bounded promotion code, never arbitrary prose.
  if (status === 400) {
    const message = (error as { response?: { data?: { message?: unknown } } })
      ?.response?.data?.message
    if (message === "Cart is pending approval") {
      throw new Error("Cart is pending approval.")
    }
    const code = typeof message === "string" && message.match(
      /^The code ([A-Za-z0-9_-]{1,48}) has already been used with this email address\. Remove it to place your order\.?$/
    )?.[1]
    if (code) {
      throw new Error(`The code ${code} has already been used with this email address. Remove it to place your order.`)
    }
  }

  switch (status) {
    case 400:
    case 422:
      throw new Error("Please check the details you entered and try again.")
    case 401:
      throw new Error("Please sign in again and retry.")
    case 403:
      throw new Error("You don’t have permission to complete this request.")
    case 404:
      throw new Error("The requested item is no longer available.")
    case 409:
      throw new Error("The details have changed. Refresh the page and try again.")
    case 429:
      throw new Error("Please wait a moment before trying again.")
    default:
      throw new Error(
        "We couldn’t complete the request. Please try again." +
        (correlationId ? ` Reference: ${correlationId}` : "")
      )
  }
}
