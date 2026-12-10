import { beforeEach, describe, expect, it } from "vitest"

import {
  clearStoredPaymentSummary,
  formatCardBrand,
  formatCardExpiry,
  formatCardLabel,
  formatPaymentMethodType,
  readStoredPaymentSummary,
  writeStoredPaymentSummary,
} from "../payment-summary"

describe("formatCardBrand", () => {
  it.each([
    ["visa", "Visa"],
    ["mastercard", "Mastercard"],
    ["amex", "American Express"],
    ["discover", "Discover"],
    ["jcb", "JCB"],
    ["diners", "Diners Club"],
    ["unionpay", "UnionPay"],
    ["cartes_bancaires", "Cartes Bancaires"],
    ["VISA", "Visa"],
  ])("%s -> %s", (brand, label) => {
    expect(formatCardBrand(brand)).toBe(label)
  })

  it("falls back to Card for empty or unknown brand", () => {
    expect(formatCardBrand("")).toBe("Card")
    expect(formatCardBrand(undefined)).toBe("Card")
    expect(formatCardBrand("unknown")).toBe("Card")
  })
})

describe("formatCardLabel", () => {
  it("joins brand and masked last4", () => {
    expect(formatCardLabel("visa", "4242")).toBe("Visa •••• 4242")
  })
})

describe("formatCardExpiry", () => {
  it("formats MM/YY with zero padding", () => {
    expect(formatCardExpiry(12, 2034)).toBe("Expires 12/34")
    expect(formatCardExpiry(3, 2030)).toBe("Expires 03/30")
  })

  it("returns null when incomplete or invalid", () => {
    expect(formatCardExpiry(undefined, 2034)).toBeNull()
    expect(formatCardExpiry(13, 2034)).toBeNull()
    expect(formatCardExpiry(1, undefined)).toBeNull()
  })
})

describe("formatPaymentMethodType", () => {
  it.each([
    ["card", "Card"],
    ["apple_pay", "Apple Pay"],
    ["google_pay", "Google Pay"],
    ["link", "Link"],
    ["klarna", "Klarna"],
    ["afterpay_clearpay", "Afterpay"],
    ["acss_debit", "Pre-authorized debit"],
    ["cashapp", "Cash App"],
    ["some_new_method", "Some New Method"],
  ])("%s -> %s", (type, label) => {
    expect(formatPaymentMethodType(type)).toBe(label)
  })
})

describe("stored payment summary", () => {
  beforeEach(() => window.sessionStorage.clear())

  it("round-trips for the same session id", () => {
    writeStoredPaymentSummary("payses_1", {
      type: "card",
      brand: "visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2034,
    })
    expect(readStoredPaymentSummary("payses_1")).toEqual({
      type: "card",
      brand: "visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2034,
    })
  })

  it("ignores and clears a summary stored for a different session", () => {
    writeStoredPaymentSummary("payses_1", { type: "apple_pay" })
    expect(readStoredPaymentSummary("payses_2")).toBeNull()
    expect(readStoredPaymentSummary("payses_1")).toBeNull()
  })

  it("returns null for malformed storage", () => {
    window.sessionStorage.setItem("guirui:payment-summary", "{nope")
    expect(readStoredPaymentSummary("payses_1")).toBeNull()
  })

  it("stores only whitelisted fields", () => {
    writeStoredPaymentSummary("payses_1", {
      type: "card",
      brand: "visa",
      last4: "4242",
      extra: "secret",
    } as never)
    const raw = window.sessionStorage.getItem("guirui:payment-summary") ?? ""
    expect(raw).not.toContain("secret")
  })

  it("clear removes it", () => {
    writeStoredPaymentSummary("payses_1", { type: "link" })
    clearStoredPaymentSummary()
    expect(readStoredPaymentSummary("payses_1")).toBeNull()
  })
})
