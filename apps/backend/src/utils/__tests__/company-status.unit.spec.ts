import { canTransition } from "../company-status"
import type { CompanyStatus } from "../wholesale"

describe("canTransition", () => {
  it.each([
    ["pending", "approved", true],
    ["pending", "rejected", true],
    ["pending", "suspended", false],
    ["approved", "suspended", true],
    ["approved", "rejected", true],
    ["approved", "approved", false],
    ["suspended", "approved", true],
    ["suspended", "rejected", true],
    ["rejected", "approved", true],
    ["rejected", "suspended", false],
    ["pending", "pending", false],
    ["suspended", "suspended", false],
    ["rejected", "rejected", false],
    ["approved", "pending", false],
  ])("canTransition(%s, %s) is %s", (from, to, expected) => {
    expect(canTransition(from as CompanyStatus, to as CompanyStatus)).toBe(
      expected,
    )
  })
})
