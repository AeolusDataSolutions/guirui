import { MedusaError } from "@medusajs/framework/utils"
import {
  eligibilityErrorType,
  reviewErrorResponse,
} from "../utils/eligibility"

describe("eligibilityErrorType", () => {
  it("maps 400 to INVALID_DATA, 403 to NOT_ALLOWED and 409 to DUPLICATE_ERROR", () => {
    expect(eligibilityErrorType(400)).toBe(MedusaError.Types.INVALID_DATA)
    expect(eligibilityErrorType(403)).toBe(MedusaError.Types.NOT_ALLOWED)
    expect(eligibilityErrorType(409)).toBe(MedusaError.Types.DUPLICATE_ERROR)
  })
})

describe("reviewErrorResponse", () => {
  it("maps a MedusaError instance to its status and message", () => {
    expect(reviewErrorResponse(new MedusaError(MedusaError.Types.INVALID_DATA, "bad"))).toEqual({ status: 400, message: "bad" })
    expect(reviewErrorResponse(new MedusaError(MedusaError.Types.NOT_ALLOWED, "no"))).toEqual({ status: 403, message: "no" })
    expect(reviewErrorResponse(new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "dup"))).toEqual({ status: 409, message: "dup" })
  })

  it("maps a plain { type, message } object, which is how workflow errors arrive", () => {
    expect(reviewErrorResponse({ type: "duplicate_error", message: "already", name: "MedusaError" })).toEqual({
      status: 409,
      message: "already",
    })
    expect(reviewErrorResponse({ type: "not_allowed", message: "not yours" })).toEqual({
      status: 403,
      message: "not yours",
    })
    expect(reviewErrorResponse({ type: "invalid_data", message: "bad token" })).toEqual({
      status: 400,
      message: "bad token",
    })
  })

  it("uses a fallback message when a mapped error has no message", () => {
    const response = reviewErrorResponse({ type: "duplicate_error" })
    expect(response?.status).toBe(409)
    expect(response?.message.length).toBeGreaterThan(0)
  })

  it("returns null for types it does not map, so they are rethrown", () => {
    expect(reviewErrorResponse(new MedusaError(MedusaError.Types.NOT_FOUND, "x"))).toBeNull()
    expect(reviewErrorResponse({ type: "not_found", message: "x" })).toBeNull()
    expect(reviewErrorResponse(new Error("boom"))).toBeNull()
    expect(reviewErrorResponse({ message: "no type" })).toBeNull()
    expect(reviewErrorResponse({ type: 409, message: "numeric type" })).toBeNull()
    expect(reviewErrorResponse("text")).toBeNull()
    expect(reviewErrorResponse(null)).toBeNull()
    expect(reviewErrorResponse(undefined)).toBeNull()
  })
})
