import assert from "node:assert/strict"
import test from "node:test"
import { checkoutStepQuery } from "../checkout-step-query.ts"

test("sends a checkout opened without a step to the next one", () => {
  assert.equal(checkoutStepQuery({}, "shipping-address"), "step=shipping-address")
})

test("replaces a step the page does not have and keeps the other parameters", () => {
  assert.equal(
    checkoutStepQuery({ cart_id: "cart_1", step: "address" }, "billing-address"),
    "cart_id=cart_1&step=billing-address"
  )
})

test("leaves a known step alone", () => {
  for (const step of ["shipping-address", "billing-address", "delivery", "contact-details", "payment", "review"]) {
    assert.equal(checkoutStepQuery({ step }, "shipping-address"), null)
  }
})

test("stays put when nothing is left to fill in", () => {
  assert.equal(checkoutStepQuery({}, null), null)
})
