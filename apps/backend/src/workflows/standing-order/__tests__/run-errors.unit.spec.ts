import { describeError } from "../run-errors"

describe("describeError", () => {
  it("keeps the message of an error, or of what a workflow throws", () => {
    expect(describeError(new Error("no stock"))).toBe("no stock")
    expect(describeError({ type: "not_allowed", message: "not approved" })).toBe("not approved")
    expect(describeError("plain")).toBe("plain")
    expect(describeError(undefined)).toBe("undefined")
  })

  it("hides keys and card numbers, and keeps dates and prices", () => {
    expect(describeError(new Error("Invalid API Key: sk_test_fake"))).toBe("Invalid API Key: [key]")
    expect(describeError(new Error("card 4242 4242 4242 4242 declined"))).toBe("card [number] declined")
    expect(describeError(new Error("total 365.85 on 2027-01-12"))).toBe("total 365.85 on 2027-01-12")
  })

  it("is short", () => {
    expect(describeError(new Error("x".repeat(1000)))).toHaveLength(300)
  })
})
