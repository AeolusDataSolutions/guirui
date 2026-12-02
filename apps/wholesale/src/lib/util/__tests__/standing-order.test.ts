import assert from "node:assert/strict"
import { test } from "node:test"
import {
  CONSENT_VERSION,
  canRepeat,
  choiceToMetadata,
  metadataToChoice,
  needsNewPaymentSession,
  nextDates,
  paymentSessionData,
  planSave,
  replacementStep,
  repeatFormState,
  todayInLosAngeles,
} from "../standing-order.ts"

const paid = { unit_price: 5000, product: { metadata: { kind: "matcha" } } }
const sample = { unit_price: 0, product: { metadata: { kind: "sample" } } }
const choice = { weeks: 4, day: 1 } as const
const stored = { weeks: 4, day: 1, consent_version: CONSENT_VERSION }

test("offers the choice only when the switch is on, the company is approved and a paid item is in the cart", () => {
  assert.ok(canRepeat({ items: [paid] }, "approved", true))
  assert.ok(canRepeat({ items: [sample, paid] }, "approved", true))
  assert.ok(!canRepeat({ items: [paid] }, "approved", false))
  assert.ok(!canRepeat({ items: [paid] }, "pending", true))
  assert.ok(!canRepeat({ items: [paid] }, "anonymous", true))
  assert.ok(!canRepeat({ items: [sample] }, "approved", true))
  assert.ok(!canRepeat({ items: [] }, "approved", true))
  assert.ok(!canRepeat({ items: null }, "approved", true))
  assert.ok(!canRepeat(null, "approved", true))
})

test("never counts the sample box as a line to repeat, even with a price", () => {
  assert.ok(!canRepeat({ items: [{ ...sample, unit_price: 100 }] }, "approved", true))
})

test("is off unless the public switch is exactly true", () => {
  const before = process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED
  try {
    for (const value of [undefined, "", "false", "TRUE", "1"]) {
      if (value === undefined) delete process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED
      else process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED = value
      assert.ok(!canRepeat({ items: [paid] }, "approved"), `switch ${String(value)}`)
    }
    process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED = "true"
    assert.ok(canRepeat({ items: [paid] }, "approved"))
  } finally {
    if (before === undefined) delete process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED
    else process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED = before
  }
})

test("stores the choice at standing_order with the current consent version", () => {
  assert.deepEqual(choiceToMetadata(choice), { standing_order: stored })
  assert.deepEqual(choiceToMetadata({ weeks: 8, day: 3 }), {
    standing_order: { weeks: 8, day: 3, consent_version: "2026-12-01" },
  })
})

test("removes only the standing_order key by sending an empty string, which Medusa's metadata merge deletes", () => {
  assert.deepEqual(choiceToMetadata(null), { standing_order: "" })
})

test("reads a stored choice back, and nothing else", () => {
  assert.deepEqual(metadataToChoice({ standing_order: stored, company_id: "c" }), choice)
  assert.equal(metadataToChoice(null), null)
  assert.equal(metadataToChoice(undefined), null)
  assert.equal(metadataToChoice({}), null)
  assert.equal(metadataToChoice({ standing_order: "" }), null)
  assert.equal(metadataToChoice({ standing_order: { ...stored, weeks: 3 } }), null)
  assert.equal(metadataToChoice({ standing_order: { ...stored, day: 4 } }), null)
  assert.equal(metadataToChoice({ standing_order: { ...stored, consent_version: "2025-01-01" } }), null)
  assert.equal(metadataToChoice({ standing_order: [stored] }), null)
})

test("lists the first three ship dates by the backend's rule", () => {
  assert.deepEqual(nextDates({ weeks: 4, day: 1 }, "2026-12-01", 3), [
    "2026-12-28",
    "2027-01-25",
    "2027-02-22",
  ])
})

test("takes the chosen weekday in the ISO week that holds today plus the cadence", () => {
  assert.deepEqual(nextDates({ weeks: 4, day: 3 }, "2026-12-01", 2), ["2026-12-30", "2027-01-27"])
  // A Sunday belongs to the week that began on the Monday before it.
  assert.deepEqual(nextDates({ weeks: 2, day: 1 }, "2026-12-06", 1), ["2026-12-14"])
  // Across the new year, and across the November clock change.
  assert.deepEqual(nextDates({ weeks: 2, day: 2 }, "2026-12-31", 2), ["2027-01-12", "2027-01-26"])
  assert.deepEqual(nextDates({ weeks: 2, day: 1 }, "2026-10-28", 3), ["2026-11-09", "2026-11-23", "2026-12-07"])
})

test("asks for no dates when the count is zero", () => {
  assert.deepEqual(nextDates(choice, "2026-12-01", 0), [])
})

test("reads today in Los Angeles, not in UTC", () => {
  assert.equal(todayInLosAngeles(new Date("2026-12-02T03:30:00Z")), "2026-12-01")
  assert.equal(todayInLosAngeles(new Date("2026-12-02T09:00:00Z")), "2026-12-02")
})

const withChoice = { items: [paid], metadata: { standing_order: stored } }

test("asks Stripe to keep the card for later only when the cart holds a valid choice", () => {
  assert.deepEqual(paymentSessionData(withChoice, true), { setup_future_usage: "off_session" })
  assert.equal(paymentSessionData({ items: [paid], metadata: { other: 1 } }, true), undefined)
  assert.equal(paymentSessionData({ items: [paid] }, true), undefined)
  assert.equal(paymentSessionData(withChoice, false), undefined)
  assert.equal(
    paymentSessionData({ items: [sample], metadata: { standing_order: stored } }, true),
    undefined
  )
})

test("replaces a payment session that does not match the cart's choice", () => {
  const saving = { data: { setup_future_usage: "off_session" } }
  const plain = { data: { client_secret: "x" } }
  assert.ok(needsNewPaymentSession(withChoice, plain, true))
  assert.ok(!needsNewPaymentSession(withChoice, saving, true))
  assert.ok(needsNewPaymentSession({ items: [paid] }, saving, true))
  assert.ok(!needsNewPaymentSession({ items: [paid] }, plain, true))
  assert.ok(!needsNewPaymentSession({ items: [paid] }, { data: null }, true))
})

const ticked = { repeat: true, weeks: 4, day: 1, agreed: true } as const

test("sends the choice once the box and the agreement are both ticked", () => {
  assert.deepEqual(planSave(null, ticked), { send: true, wanted: choice })
  assert.deepEqual(planSave(null, { ...ticked, agreed: false }), { send: false, wanted: null })
  assert.deepEqual(planSave(null, { ...ticked, repeat: false }), { send: false, wanted: null })
})

test("sends a change of cadence or day", () => {
  assert.deepEqual(planSave(choice, { ...ticked, weeks: 8 }), {
    send: true,
    wanted: { weeks: 8, day: 1 },
  })
  assert.deepEqual(planSave(choice, ticked), { send: false, wanted: choice })
})

test("removes the choice on untick even when the cart prop has not caught up with the tick", () => {
  // Tick (sent), then untick before the cart refreshes: the last thing sent was the choice.
  const afterTick = planSave(null, ticked)
  assert.ok(afterTick.send)
  assert.deepEqual(planSave(afterTick.wanted, { ...ticked, repeat: false, agreed: false }), {
    send: true,
    wanted: null,
  })
  assert.deepEqual(planSave(choice, { ...ticked, agreed: false }), { send: true, wanted: null })
})

test("does not resend a removal that was already sent", () => {
  assert.deepEqual(planSave(null, { ...ticked, repeat: false, agreed: false }), {
    send: false,
    wanted: null,
  })
})

test("puts the form back to the last saved choice when a save fails", () => {
  assert.deepEqual(repeatFormState(null), { repeat: false, weeks: 4, day: 1, agreed: false })
  assert.deepEqual(repeatFormState({ weeks: 6, day: 3 }), {
    repeat: true,
    weeks: 6,
    day: 3,
    agreed: true,
  })
})

test("holds the card form while a mismatched session is replaced and retries a bounded number of times", () => {
  assert.equal(replacementStep({ stale: false, inFlight: false, attempts: 0 }), "none")
  assert.equal(replacementStep({ stale: true, inFlight: false, attempts: 0 }), "replace")
  assert.equal(replacementStep({ stale: true, inFlight: true, attempts: 1 }), "wait")
  assert.equal(replacementStep({ stale: true, inFlight: false, attempts: 2 }), "replace")
  assert.equal(replacementStep({ stale: true, inFlight: false, attempts: 3 }), "failed")
})
