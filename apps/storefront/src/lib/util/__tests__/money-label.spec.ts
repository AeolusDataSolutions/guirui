import { describe, expect, it } from "vitest"

import { convertToLocale } from "../money"

describe("convertToLocale labelCurrency", () => {
  it("prefixes USD with US$ and CAD with CA$", () => {
    expect(convertToLocale({ amount: 34.2, currency_code: "usd", labelCurrency: true })).toBe("US$34.20")
    expect(convertToLocale({ amount: 105.3, currency_code: "cad", labelCurrency: true })).toBe("CA$105.30")
  })

  it("keeps the default formatting when the option is off", () => {
    expect(convertToLocale({ amount: 34.2, currency_code: "usd" })).toBe("$34.20")
    expect(convertToLocale({ amount: 34.2, currency_code: "cad" })).toBe("CA$34.20")
  })

  it("leaves other currencies to the default formatting", () => {
    expect(convertToLocale({ amount: 10, currency_code: "eur", labelCurrency: true })).toBe("€10.00")
  })
})
