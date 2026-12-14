import assert from "node:assert/strict"
import { test } from "node:test"
import {
  needsSubscriptionCartTransfer,
  normalizeSubscriptionSignInCode,
  subscriptionAccountPath,
  subscriptionCheckoutGate,
} from "../subscription-sign-in.ts"

test("normalizes a pasted six-digit code and rejects anything else", () => {
  assert.equal(normalizeSubscriptionSignInCode("12 34 56"), "123456")
  assert.equal(normalizeSubscriptionSignInCode(" 123456 "), "123456")
  assert.equal(normalizeSubscriptionSignInCode("12345"), null)
  assert.equal(normalizeSubscriptionSignInCode("1234567"), null)
  assert.equal(normalizeSubscriptionSignInCode("12a456"), null)
  assert.equal(normalizeSubscriptionSignInCode(null), null)
})

test("keeps the localized subscription path and encodes the id", () => {
  assert.equal(subscriptionAccountPath("CA"), "/ca/account/subscriptions")
  assert.equal(
    subscriptionAccountPath("us", "sub 1/2?x"),
    "/us/account/subscriptions/sub%201%2F2%3Fx"
  )
  assert.equal(
    subscriptionAccountPath("../evil"),
    "/us/account/subscriptions"
  )
})

test("lets guests straight to checkout and only gates a signed-in cart transfer", () => {
  // Guest subscription cart: no gate, the checkout form renders.
  assert.equal(
    subscriptionCheckoutGate({
      isSubscriptionCart: true,
      needsCartTransfer: false,
      hasSubscriptionNotice: false,
    }),
    null
  )
  // Signed-in identity mismatch: the transfer prompt still gates checkout.
  assert.equal(
    subscriptionCheckoutGate({
      isSubscriptionCart: true,
      needsCartTransfer: true,
      hasSubscriptionNotice: false,
    }),
    "transfer"
  )
  // A subscription notice takes precedence over the transfer gate.
  assert.equal(
    subscriptionCheckoutGate({
      isSubscriptionCart: true,
      needsCartTransfer: true,
      hasSubscriptionNotice: true,
    }),
    null
  )
  // Non-subscription carts are never gated.
  assert.equal(
    subscriptionCheckoutGate({
      isSubscriptionCart: false,
      needsCartTransfer: false,
      hasSubscriptionNotice: false,
    }),
    null
  )
})

test("only asks for a cart transfer when a signed-in customer has an unattached subscription cart", () => {
  assert.equal(needsSubscriptionCartTransfer(true, undefined, "cus_1"), true)
  assert.equal(needsSubscriptionCartTransfer(true, null, "cus_1"), true)
  assert.equal(needsSubscriptionCartTransfer(true, "cus_2", "cus_1"), true)
  assert.equal(needsSubscriptionCartTransfer(true, "cus_1", "cus_1"), false)
  assert.equal(needsSubscriptionCartTransfer(false, undefined, "cus_1"), false)
  assert.equal(needsSubscriptionCartTransfer(true, undefined, null), false)
})
