import type { CompanyStatus } from "../../../utils/wholesale"
import { availableActions, statusBadgeColor } from "../company-status"

it.each([
  ["pending", ["approve", "reject"]],
  ["approved", ["suspend", "reject"]],
  ["suspended", ["reinstate", "reject"]],
  ["rejected", ["approve"]],
])("offers the right actions for %s", (status, actions) => {
  expect(availableActions(status as CompanyStatus)).toEqual(actions)
})

it("colours each status", () => {
  expect(statusBadgeColor("pending")).toBe("orange")
  expect(statusBadgeColor("approved")).toBe("green")
  expect(statusBadgeColor("rejected")).toBe("red")
  expect(statusBadgeColor("suspended")).toBe("grey")
})
