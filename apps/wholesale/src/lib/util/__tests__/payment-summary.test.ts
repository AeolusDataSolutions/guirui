import assert from "node:assert/strict"
import test from "node:test"
import {
  formatCardExpiry,
  formatCardLabel,
  formatPaymentMethodType,
} from "../payment-summary.ts"

test("formats card brand and last4 digits", () => {
  assert.equal(formatCardLabel("visa", "4242"), "Visa •••• 4242")
  assert.equal(formatCardLabel("amex", "0005"), "American Express •••• 0005")
  assert.equal(formatCardLabel(undefined, "1234"), "Card •••• 1234")
})

test("formats valid card expiry and rejects invalid dates", () => {
  assert.equal(formatCardExpiry(4, 2034), "Expires 04/34")
  assert.equal(formatCardExpiry(12, 2029), "Expires 12/29")
  assert.equal(formatCardExpiry(0, 2029), null)
  assert.equal(formatCardExpiry(undefined, 2029), null)
})

test("formats Stripe payment method types cleanly", () => {
  assert.equal(formatPaymentMethodType("card"), "Card")
  assert.equal(formatPaymentMethodType("acss_debit"), "Pre-authorized debit")
  assert.equal(formatPaymentMethodType("us_bank_account"), "Bank account")
})
