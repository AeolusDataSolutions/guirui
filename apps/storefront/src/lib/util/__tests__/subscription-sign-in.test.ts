import assert from "node:assert/strict"
import { test } from "node:test"
import {
  needsSubscriptionCartTransfer,
  normalizeSubscriptionSignInCode,
  subscriptionAccountPath,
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

test("only asks for a cart transfer when a signed-in customer has an unattached subscription cart", () => {
  assert.equal(needsSubscriptionCartTransfer(true, true, undefined, "cus_1"), true)
  assert.equal(needsSubscriptionCartTransfer(true, true, null, "cus_1"), true)
  assert.equal(needsSubscriptionCartTransfer(true, true, "cus_2", "cus_1"), true)
  assert.equal(needsSubscriptionCartTransfer(true, true, "cus_1", "cus_1"), false)
  assert.equal(needsSubscriptionCartTransfer(false, true, undefined, "cus_1"), false)
  assert.equal(needsSubscriptionCartTransfer(true, false, undefined, "cus_1"), false)
  assert.equal(needsSubscriptionCartTransfer(true, true, undefined, null), false)
})
