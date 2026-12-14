import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  cardSetupStep,
  parseCardSetupStart,
  returnedSetupSecret,
} from "../subscription-card.ts"

describe("cardSetupStep", () => {
  it("saves only a succeeded SetupIntent that names its card", () => {
    assert.deepEqual(cardSetupStep("succeeded", "pm_1"), { action: "save", paymentMethodId: "pm_1" })
  })

  it("does not save a card that is still pending or has no card", () => {
    assert.deepEqual(cardSetupStep("requires_action", "pm_1"), { action: "error" })
    assert.deepEqual(cardSetupStep("succeeded", undefined), { action: "error" })
    assert.deepEqual(cardSetupStep("succeeded", { id: "pm_1" }), { action: "error" })
  })
})

describe("parseCardSetupStart", () => {
  it("reads the client secret and the provider the card is saved to", () => {
    assert.deepEqual(
      parseCardSetupStart({ provider_id: "pp_stripe_stripe-ca", client_secret: "seti_1_secret_x" }),
      { clientSecret: "seti_1_secret_x", providerId: "pp_stripe_stripe-ca" }
    )
  })

  it("rejects an answer without both values", () => {
    assert.equal(parseCardSetupStart({ provider_id: "pp_stripe_stripe" }), null)
    assert.equal(parseCardSetupStart({ client_secret: "seti_1_secret_x" }), null)
    assert.equal(parseCardSetupStart(null), null)
  })
})

describe("returnedSetupSecret", () => {
  it("returns the SetupIntent secret when Stripe sent the buyer back for this subscription", () => {
    const search = "?card_for=sub_1&setup_intent=seti_1&setup_intent_client_secret=seti_1_secret_x&redirect_status=succeeded"
    assert.equal(returnedSetupSecret(search, "sub_1"), "seti_1_secret_x")
  })

  it("ignores a return for another subscription or a page without one", () => {
    const search = "?card_for=sub_2&setup_intent_client_secret=seti_1_secret_x"
    assert.equal(returnedSetupSecret(search, "sub_1"), null)
    assert.equal(returnedSetupSecret("?card_for=sub_1", "sub_1"), null)
    assert.equal(returnedSetupSecret("", "sub_1"), null)
  })
})
