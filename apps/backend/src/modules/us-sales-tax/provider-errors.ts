import { MedusaError } from "@medusajs/framework/utils"
import { StripeTaxError } from "./stripe-tax-error"

/** The logger the tax module hands providers. Optional: tests pass none. */
export type ProviderLogger = {
  warn: (message: string) => void
  error: (message: string) => void
}

export const INVALID_LOCATION_CODE = "customer_tax_location_invalid"

export const INVALID_LOCATION_MESSAGE =
  "We could not calculate sales tax for that address. Check the ZIP code and state."

/** Shown for every other failure. The detail goes to the server log only. */
export const CALCULATION_FAILED_MESSAGE =
  "We couldn't calculate sales tax right now. Please try again in a moment."

const API_KEY_PATTERN = /\b[sr]k_(?:live|test)_[A-Za-z0-9*_]+/g

/**
 * One line of detail for the server log. Stripe's own message can echo part of
 * a key ("Invalid API Key provided: sk_live_****abcd"), so key-shaped text is
 * masked. The request body and the configured key are never part of the text.
 */
function describeFailure(error: unknown): string {
  const message = (error instanceof Error ? error.message : "unknown error").replace(
    API_KEY_PATTERN,
    "[redacted key]"
  )
  if (error instanceof StripeTaxError) {
    return `status=${error.status} code=${error.code ?? "none"} type=${error.type ?? "none"} message=${message}`
  }
  return `message=${message}`
}

/**
 * The error the storefront sees. An address Stripe cannot place keeps its
 * actionable message; everything else (Stripe errors, network failures,
 * unexpected responses) becomes one fixed message, because the HTTP body shows
 * the message. What actually went wrong is logged for the operator.
 */
export function toCustomerError(error: unknown, logger?: ProviderLogger): MedusaError {
  if (error instanceof StripeTaxError && error.code === INVALID_LOCATION_CODE) {
    return new MedusaError(MedusaError.Types.INVALID_DATA, INVALID_LOCATION_MESSAGE)
  }
  logger?.error(`[us-sales-tax] tax calculation failed: ${describeFailure(error)}`)
  return new MedusaError(MedusaError.Types.UNEXPECTED_STATE, CALCULATION_FAILED_MESSAGE)
}

/** An internal-consistency failure, such as Stripe returning too few lines. */
export function toInconsistencyError(detail: string, logger?: ProviderLogger): MedusaError {
  return toCustomerError(new Error(detail), logger)
}
