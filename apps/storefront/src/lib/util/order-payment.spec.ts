import { describe, expect, it } from "vitest"

import { describeOrderPayment } from "./order-payment"

const base = {
  provider_id: "pp_stripe_stripe",
  amount: 300,
  created_at: "2026-12-10T15:31:35.000Z",
}

describe("describeOrderPayment", () => {
  it("formats a card with brand, last4 and expiry", () => {
    const d = describeOrderPayment({
      ...base,
      data: {
        payment_method: {
          id: "pm_1",
          type: "card",
          card: { brand: "visa", last4: "4242", exp_month: 1, exp_year: 2028, wallet: null },
        },
      },
    })
    expect(d).toMatchObject({
      kind: "card",
      primary: "Visa •••• 4242",
      secondary: "Expires 01/28",
      brand: "visa",
    })
  })

  it("labels a wallet card with the wallet and last4", () => {
    const d = describeOrderPayment({
      ...base,
      data: {
        payment_method: {
          type: "card",
          card: { brand: "mastercard", last4: "1111", exp_month: 12, exp_year: 2030, wallet: { type: "apple_pay" } },
        },
      },
    })
    expect(d.primary).toBe("Apple Pay •••• 1111")
    expect(d.secondary).toBe("Expires 12/30")
    expect(d.kind).toBe("wallet")
  })

  it("uses the method-type label for klarna and others", () => {
    expect(
      describeOrderPayment({ ...base, data: { payment_method: { type: "klarna" } } })
        .primary
    ).toBe("Klarna")
    expect(
      describeOrderPayment({ ...base, data: { payment_method: { type: "acss_debit" } } })
        .primary
    ).toBe("Pre-authorized debit")
  })

  it("falls back for a plain string id or missing data", () => {
    for (const data of [{ payment_method: "pm_123" }, {}, null, undefined]) {
      const d = describeOrderPayment({ ...base, data } as never)
      expect(d.kind).toBe("unknown")
      expect(d.primary).toBeNull()
      expect(d.secondary).toBeNull()
    }
  })

  it("skips a malformed expiry and a card without last4", () => {
    const d = describeOrderPayment({
      ...base,
      data: { payment_method: { type: "card", card: { brand: "amex", last4: "0005" } } },
    })
    expect(d.primary).toBe("American Express •••• 0005")
    expect(d.secondary).toBeNull()
    const e = describeOrderPayment({
      ...base,
      data: { payment_method: { type: "card", card: { brand: "visa" } } },
    })
    expect(e.primary).toBe("Visa")
  })
})
