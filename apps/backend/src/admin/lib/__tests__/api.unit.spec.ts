import {
  buildQuery,
  canSubmitReject,
  canSubmitReply,
  errorMessageFromBody,
} from "../api"

describe("buildQuery", () => {
  it("returns an empty string when no params are set", () => {
    expect(buildQuery({})).toBe("")
    expect(buildQuery({ status: undefined, order_id: null, limit: "" })).toBe("")
  })

  it("builds a query string and skips empty values", () => {
    expect(buildQuery({ status: "pending", order_id: undefined, limit: 20 })).toBe(
      "?status=pending&limit=20"
    )
  })

  it("keeps zero as a value", () => {
    expect(buildQuery({ offset: 0 })).toBe("?offset=0")
  })

  it("encodes reserved characters", () => {
    expect(buildQuery({ order_id: "ord_1&x=y" })).toBe("?order_id=ord_1%26x%3Dy")
  })
})

describe("canSubmitReject", () => {
  it("requires a non-blank reason", () => {
    expect(canSubmitReject("")).toBe(false)
    expect(canSubmitReject("   \n\t ")).toBe(false)
  })

  it("accepts a trimmed reason up to 500 characters", () => {
    expect(canSubmitReject("  Harassment in the body  ")).toBe(true)
    expect(canSubmitReject("a".repeat(500))).toBe(true)
  })

  it("rejects a reason over 500 characters", () => {
    expect(canSubmitReject("a".repeat(501))).toBe(false)
  })
})

describe("canSubmitReply", () => {
  it("requires a non-blank reply up to 2000 characters", () => {
    expect(canSubmitReply("   ")).toBe(false)
    expect(canSubmitReply("Thank you for the feedback.")).toBe(true)
    expect(canSubmitReply("a".repeat(2000))).toBe(true)
    expect(canSubmitReply("a".repeat(2001))).toBe(false)
  })
})

describe("errorMessageFromBody", () => {
  it("prefers the server message", () => {
    expect(errorMessageFromBody({ message: "Reject reason is required" }, 400)).toBe(
      "Reject reason is required"
    )
  })

  it("falls back to the error field", () => {
    expect(errorMessageFromBody({ error: "Forbidden" }, 403)).toBe("Forbidden")
  })

  it("falls back to a status message when the body has no text", () => {
    expect(errorMessageFromBody(null, 500)).toBe("Request failed with status 500")
    expect(errorMessageFromBody({ message: "   " }, 502)).toBe(
      "Request failed with status 502"
    )
  })
})
