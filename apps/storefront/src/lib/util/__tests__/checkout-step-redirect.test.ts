import assert from "node:assert/strict"
import { test } from "node:test"
import { checkoutStepRedirect } from "../checkout-step-redirect.ts"

const base = { countryCode: "ca", switchedFrom: null, hasShippingAddress: true }

test("a move on this request restarts at the address step and keeps the notice", () => {
  for (const step of [undefined, "delivery", "payment", "review"]) {
    assert.equal(
      checkoutStepRedirect({ ...base, step, switchedFrom: "usd" }),
      "/ca/checkout?step=address&switched=usd"
    )
  }
})

test("later steps need a shipping address", () => {
  assert.equal(
    checkoutStepRedirect({ ...base, step: "payment", hasShippingAddress: false }),
    "/ca/checkout?step=address"
  )
})

test("the address step and complete carts render as asked", () => {
  assert.equal(checkoutStepRedirect({ ...base, step: "address", switchedFrom: "usd" }), null)
  assert.equal(checkoutStepRedirect({ ...base, step: "payment" }), null)
  assert.equal(checkoutStepRedirect({ ...base, step: undefined, hasShippingAddress: false }), null)
})
