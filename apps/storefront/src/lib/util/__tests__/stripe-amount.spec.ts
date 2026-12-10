import { describe, expect, it } from "vitest"

import { toStripeMinorUnits } from "../stripe-amount"

describe("toStripeMinorUnits", () => {
  it("multiplies two-decimal currencies by 100", () => {
    expect(toStripeMinorUnits(112.5, "cad")).toBe(11250)
    expect(toStripeMinorUnits(10, "USD")).toBe(1000)
  })

  it("rounds away floating point noise", () => {
    expect(toStripeMinorUnits(19.99, "usd")).toBe(1999)
    expect(toStripeMinorUnits(0.29, "usd")).toBe(29)
    expect(toStripeMinorUnits(1.005, "usd")).toBe(101)
  })

  it("leaves zero-decimal currencies as they are", () => {
    expect(toStripeMinorUnits(1500, "jpy")).toBe(1500)
    expect(toStripeMinorUnits(1500.4, "JPY")).toBe(1500)
  })

  it("uses three decimals, rounded to ten, for three-decimal currencies", () => {
    expect(toStripeMinorUnits(1.234, "kwd")).toBe(1230)
  })

  it("treats a missing currency as two-decimal", () => {
    expect(toStripeMinorUnits(2, undefined)).toBe(200)
  })

  it("returns 0 for missing or invalid amounts", () => {
    expect(toStripeMinorUnits(undefined, "usd")).toBe(0)
    expect(toStripeMinorUnits(Number.NaN, "usd")).toBe(0)
    expect(toStripeMinorUnits(-5, "usd")).toBe(0)
  })
})
