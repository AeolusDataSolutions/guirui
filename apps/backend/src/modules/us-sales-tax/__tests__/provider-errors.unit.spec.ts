import { MedusaError } from "@medusajs/framework/utils"
import {
  CALCULATION_FAILED_MESSAGE,
  INVALID_LOCATION_MESSAGE,
  toCustomerError,
  toInconsistencyError,
} from "../provider-errors"
import { StripeTaxError } from "../stripe-tax-error"

function makeLogger() {
  return { warn: jest.fn(), error: jest.fn() }
}

describe("toCustomerError", () => {
  it("keeps an actionable message for an address Stripe cannot place, without logging", () => {
    const logger = makeLogger()
    const error = toCustomerError(
      new StripeTaxError("raw text", { status: 400, code: "customer_tax_location_invalid" }),
      logger
    )

    expect(error.type).toBe(MedusaError.Types.INVALID_DATA)
    expect(error.message).toBe(INVALID_LOCATION_MESSAGE)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("hides every other failure behind one fixed message and logs the detail", () => {
    const logger = makeLogger()
    const error = toCustomerError(
      new StripeTaxError("Stripe is down", { status: 503, code: "api_error", type: "api_error" }),
      logger
    )

    expect(error.type).toBe(MedusaError.Types.UNEXPECTED_STATE)
    expect(error.message).toBe(CALCULATION_FAILED_MESSAGE)
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] tax calculation failed: status=503 code=api_error type=api_error message=Stripe is down"
    )
  })

  it("logs placeholders when a Stripe error has no code or type", () => {
    const logger = makeLogger()
    toCustomerError(new StripeTaxError("odd", { status: 500 }), logger)
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] tax calculation failed: status=500 code=none type=none message=odd"
    )
  })

  it("logs network-style failures, which are plain errors", () => {
    const logger = makeLogger()
    toCustomerError(new Error("socket hang up"), logger)
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] tax calculation failed: message=socket hang up"
    )
  })

  it("describes a thrown value that is not an Error", () => {
    const logger = makeLogger()
    const error = toCustomerError("plain text", logger)
    expect(error.message).toBe(CALCULATION_FAILED_MESSAGE)
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] tax calculation failed: message=unknown error"
    )
  })

  it("masks secret and restricted key fragments in the logged message", () => {
    const logger = makeLogger()
    toCustomerError(
      new Error("bad key sk_test_****1234 and rk_live_abcDEF123 were rejected"),
      logger
    )
    const logged = String(logger.error.mock.calls[0][0])
    expect(logged).toBe(
      "[us-sales-tax] tax calculation failed: message=bad key [redacted key] and [redacted key] were rejected"
    )
  })

  it("works without a logger", () => {
    expect(toCustomerError(new Error("boom")).message).toBe(CALCULATION_FAILED_MESSAGE)
  })
})

describe("toInconsistencyError", () => {
  it("returns the fixed message and logs the detail", () => {
    const logger = makeLogger()
    const error = toInconsistencyError("Stripe did not return shipping tax", logger)

    expect(error.type).toBe(MedusaError.Types.UNEXPECTED_STATE)
    expect(error.message).toBe(CALCULATION_FAILED_MESSAGE)
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] tax calculation failed: message=Stripe did not return shipping tax"
    )
  })
})
