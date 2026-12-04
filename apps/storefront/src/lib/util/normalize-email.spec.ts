import { expect, it } from "vitest"
import { normalizeEmail } from "./normalize-email"

it("lowercases and trims an email", () => {
  expect(normalizeEmail("  Friend@Example.COM ")).toBe("friend@example.com")
})

it("returns undefined for a missing, blank or non-string value", () => {
  expect(normalizeEmail(null)).toBeUndefined()
  expect(normalizeEmail(undefined)).toBeUndefined()
  expect(normalizeEmail("   ")).toBeUndefined()
  expect(normalizeEmail(new File([], "x"))).toBeUndefined()
})
