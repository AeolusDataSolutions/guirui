import { describe, expect, it } from "vitest"

import { reusableClientSecret } from "../stripe-session"

const P = "pp_stripe_stripe"
const cart = (sessions: unknown[], total = 112.5) =>
  ({ total, payment_collection: { payment_sessions: sessions } }) as never
const session = (over = {}) => ({
  provider_id: P,
  status: "pending",
  amount: 112.5,
  data: { client_secret: "pi_1_secret_x" },
  ...over,
})

describe("reusableClientSecret", () => {
  it("returns the secret of a matching pending session", () => {
    expect(reusableClientSecret(cart([session()]), P)).toBe("pi_1_secret_x")
  })

  it("is null without a session, a secret, or a pending status", () => {
    expect(reusableClientSecret(cart([]), P)).toBeNull()
    expect(reusableClientSecret(null, P)).toBeNull()
    expect(reusableClientSecret(cart([session({ data: {} })]), P)).toBeNull()
    expect(
      reusableClientSecret(cart([session({ status: "canceled" })]), P)
    ).toBeNull()
  })

  it("is null for another provider", () => {
    expect(reusableClientSecret(cart([session()]), "pp_stripe_stripe-ca")).toBeNull()
  })

  it("is null when the session amount no longer matches the total", () => {
    expect(reusableClientSecret(cart([session({ amount: 100 })]), P)).toBeNull()
  })

  it("requires a saved card for subscription carts", () => {
    const plain = cart([session()])
    expect(reusableClientSecret(plain, P, { requireSavedCard: true })).toBeNull()
    const saved = cart([
      session({
        data: {
          client_secret: "pi_s",
          setup_future_usage: "off_session",
          customer: "cus_1",
        },
      }),
    ])
    expect(reusableClientSecret(saved, P, { requireSavedCard: true })).toBe("pi_s")
  })
})
