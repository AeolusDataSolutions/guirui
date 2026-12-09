import assert from "node:assert/strict"
import { test } from "node:test"
import {
  CONSENT_VERSION,
  attentionOf,
  buyerMessage,
  cardSetupStep,
  listRow,
  canEdit,
  canRepeat,
  canSkip,
  clampQuantity,
  draftChanged,
  draftProblem,
  editTarget,
  pastRuns,
  retryNote,
  runDates,
  runLabel,
  shownTotal,
  standingOrderForOrder,
  confirmationNextShipOn,
  variantLabel,
  toAddressInput,
  upcomingRun,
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

const run = (over: Record<string, unknown> = {}) => ({
  id: "sorun_1",
  ship_on: "2026-12-14",
  charge_on: "2026-12-13",
  status: "scheduled",
  told_amount: null,
  told_lines: null,
  reminded_at: null,
  retry_on: null,
  order_id: null,
  ...over,
})
const standing = (over: Record<string, unknown> = {}) => ({
  status: "active",
  paused_reason: null,
  next_ship_on: "2026-12-14",
  next_charge_on: "2026-12-13",
  runs: [run()],
  ...over,
})

test("labels a run by what the buyer should read", () => {
  assert.equal(runLabel(run()), "scheduled")
  assert.equal(runLabel(run({ status: "reminded" })), "reminded")
  assert.equal(runLabel(run({ status: "processing" })), "charging")
  assert.equal(runLabel(run({ status: "succeeded", order_id: "order_1" })), "shipped")
  assert.equal(runLabel(run({ status: "held" })), "held")
  assert.equal(runLabel(run({ status: "failed" })), "declined")
  assert.equal(runLabel(run({ status: "skipped" })), "skipped")
  assert.equal(runLabel(run({ status: "needs_attention" })), "attention")
  assert.equal(runLabel(run({ status: "mystery" })), "unknown")
})

test("a run waiting for its second card attempt is labeled retrying", () => {
  assert.equal(runLabel(run({ status: "processing", retry_on: "2026-12-15", attempt: 2 })), "retrying")
  assert.equal(runLabel(run({ status: "failed", retry_on: "2026-12-15", attempt: 2 })), "declined")
  // Tried again by Guirui, or reminded again: no card was declined.
  assert.equal(runLabel(run({ status: "reminded", retry_on: "2026-12-15", attempt: 1 })), "reminded")
  assert.equal(runLabel(run({ status: "processing", retry_on: "2026-12-15", attempt: 1 })), "charging")
  assert.equal(runLabel(run({ status: "reminded", retry_on: "2026-12-15" })), "reminded")
})

test("a canceled standing order cannot be edited, any other can", () => {
  assert.equal(canEdit(standing({ status: "canceled" }), "2026-12-01"), false)
  assert.equal(canEdit(standing(), "2026-12-01"), true)
  assert.equal(canEdit(standing({ status: "paused", runs: [] }), "2026-12-01"), true)
})

test("an edit before the charge day is for the open run, on or after it for the next", () => {
  assert.deepEqual(editTarget(standing(), "2026-12-12"), { applies: "upcoming", shipOn: "2026-12-14" })
  assert.deepEqual(editTarget(standing(), "2026-12-13"), { applies: "following", shipOn: "2026-12-14" })
  assert.deepEqual(editTarget(standing(), "2026-12-14"), { applies: "following", shipOn: "2026-12-14" })
})

test("an edit while a run is being charged is for the one after it", () => {
  const busy = standing({ runs: [run({ status: "processing" })] })
  assert.deepEqual(editTarget(busy, "2026-12-01"), { applies: "following", shipOn: "2026-12-14" })
  const retrying = standing({ runs: [run({ status: "reminded", retry_on: "2026-12-16" })] })
  assert.deepEqual(editTarget(retrying, "2026-12-01"), { applies: "following", shipOn: "2026-12-14" })
})

test("edit targets of a paused, canceled or run-less order", () => {
  assert.deepEqual(editTarget(standing({ status: "paused", paused_reason: "buyer", runs: [] }), "2026-12-01"), {
    applies: "resume",
    shipOn: null,
    pausedBy: "you",
  })
  assert.equal(editTarget(standing({ status: "canceled" }), "2026-12-01"), null)
  assert.deepEqual(
    editTarget(standing({ runs: undefined, next_ship_on: null, next_charge_on: null }), "2026-12-01"),
    { applies: "following", shipOn: null }
  )
  assert.deepEqual(editTarget(standing({ runs: undefined }), "2026-12-01"), {
    applies: "upcoming",
    shipOn: "2026-12-14",
  })
})

test("the upcoming run is the earliest one nothing has finished", () => {
  const runs = [
    run({ id: "later", ship_on: "2027-01-11", charge_on: "2027-01-10" }),
    run({ id: "now", status: "reminded" }),
    run({ id: "past", ship_on: "2026-11-16", charge_on: "2026-11-15", status: "succeeded" }),
  ]
  assert.equal(upcomingRun({ runs })?.id, "now")
  assert.equal(upcomingRun({ runs: [runs[2]] }), null)
  assert.equal(upcomingRun({}), null)
})

test("skipping is offered only for a quiet run before its charge day", () => {
  assert.equal(canSkip(standing(), "2026-12-12"), true)
  assert.equal(canSkip(standing(), "2026-12-13"), false)
  assert.equal(canSkip(standing({ runs: [run({ status: "processing" })] }), "2026-12-01"), false)
  assert.equal(canSkip(standing({ runs: [run({ retry_on: "2026-12-16" })] }), "2026-12-01"), false)
  assert.equal(canSkip(standing({ status: "paused", runs: [] }), "2026-12-01"), false)
  assert.equal(canSkip(standing({ runs: [] }), "2026-12-01"), false)
})

test("says in plain words why an order is paused", () => {
  const paused = (paused_reason: string | null) =>
    attentionOf(standing({ status: "paused", paused_reason, runs: [] }))
  assert.deepEqual(paused("buyer"), { key: "pausedByYou", shipOn: null })
  assert.equal(paused("admin")?.key, "pausedByGuirui")
  assert.equal(paused("company_suspended")?.key, "companySuspended")
  assert.equal(paused("The card was declined twice.")?.key, "cardDeclined")
  assert.equal(paused("The business is not approved.")?.key, "companyNotApproved")
  assert.equal(paused("The payment was canceled.")?.key, "paymentFailed")
  assert.equal(paused("something new")?.key, "pausedOther")
  assert.equal(paused(null)?.key, "pausedOther")
})

test("an active order shows the trouble of its latest finished run only", () => {
  const withRuns = (...runs: ReturnType<typeof run>[]) => attentionOf(standing({ runs }))
  const next = run({ id: "next", ship_on: "2027-01-11", charge_on: "2027-01-10" })
  const closed = (status: string) =>
    run({ id: "old", ship_on: "2026-12-14", charge_on: "2026-12-13", status })
  assert.deepEqual(withRuns(next, closed("held")), { key: "runHeld", shipOn: "2026-12-14" })
  assert.equal(withRuns(next, closed("failed"))?.key, "cardDeclined")
  assert.equal(withRuns(next, closed("needs_attention"))?.key, "runAttention")
  assert.equal(withRuns(next, closed("succeeded")), null)
  assert.equal(withRuns(next, closed("skipped")), null)
  assert.equal(withRuns(next), null)
  assert.equal(attentionOf(standing({ status: "canceled" })), null)
})

test("shows the backend message only where it is written for buyers", () => {
  assert.equal(buyerMessage(409, "Guirui paused this standing order. Contact Guirui to resume it."), "Guirui paused this standing order. Contact Guirui to resume it.")
  assert.equal(buyerMessage(400, "There is not enough stock."), "There is not enough stock.")
  assert.equal(buyerMessage(400, "Invalid request: Field 'items' is required"), null)
  assert.equal(buyerMessage(403, "Standing orders are only on the wholesale site."), null)
  assert.equal(buyerMessage(500, "boom"), null)
  assert.equal(buyerMessage(409, "   "), null)
  assert.equal(buyerMessage(undefined, "x"), null)
})

test("quantities are whole numbers from 1 to 200", () => {
  assert.equal(clampQuantity("12"), 12)
  assert.equal(clampQuantity(200), 200)
  assert.equal(clampQuantity("1"), 1)
  assert.equal(clampQuantity("0"), null)
  assert.equal(clampQuantity("201"), null)
  assert.equal(clampQuantity("2.5"), null)
  assert.equal(clampQuantity(""), null)
  assert.equal(clampQuantity("abc"), null)
})

test("a draft needs one to fifty distinct lines with valid quantities", () => {
  assert.equal(draftProblem([{ variant_id: "a", quantity: 3 }]), null)
  assert.equal(draftProblem([]), "empty")
  assert.equal(
    draftProblem([
      { variant_id: "a", quantity: 1 },
      { variant_id: "a", quantity: 2 },
    ]),
    "duplicate"
  )
  assert.equal(draftProblem([{ variant_id: "a", quantity: 0 }]), "quantity")
  assert.equal(draftProblem([{ variant_id: "a", quantity: 201 }]), "quantity")
  assert.equal(
    draftProblem(Array.from({ length: 51 }, (_, i) => ({ variant_id: `v${i}`, quantity: 1 }))),
    "tooMany"
  )
})

test("a draft that matches the saved items is not a change", () => {
  const saved = [
    { variant_id: "a", quantity: 3, held_amount: null, held_until: null },
    { variant_id: "b", quantity: 1, held_amount: 10, held_until: "2027-01-01" },
  ]
  assert.equal(
    draftChanged(saved, [
      { variant_id: "b", quantity: 1 },
      { variant_id: "a", quantity: 3 },
    ]),
    false
  )
  assert.equal(draftChanged(saved, [{ variant_id: "a", quantity: 3 }]), true)
  assert.equal(
    draftChanged(saved, [
      { variant_id: "a", quantity: 4 },
      { variant_id: "b", quantity: 1 },
    ]),
    true
  )
})

test("an address is sent with only the fields the backend accepts", () => {
  const sent = toAddressInput({
    id: "caaddr_1",
    created_at: "x",
    first_name: " Ana ",
    last_name: "Ng",
    company: null,
    address_1: "1 Main St",
    address_2: "",
    city: "Portland",
    province: "OR",
    postal_code: "97201",
    country_code: "US",
    phone: undefined,
  })
  assert.deepEqual(sent, {
    first_name: "Ana",
    last_name: "Ng",
    company: null,
    address_1: "1 Main St",
    address_2: null,
    city: "Portland",
    province: "OR",
    postal_code: "97201",
    country_code: "us",
    phone: null,
  })
  assert.equal(toAddressInput({ first_name: "Ana" }), null)
})

test("a card is saved only from a succeeded setup that names its payment method", () => {
  assert.deepEqual(cardSetupStep("succeeded", "pm_1"), { action: "save", paymentMethodId: "pm_1" })
  assert.deepEqual(cardSetupStep("succeeded", null), { action: "error" })
  assert.deepEqual(cardSetupStep("succeeded", { id: "pm_1" }), { action: "error" })
  for (const status of ["requires_action", "requires_payment_method", "processing", "canceled", undefined]) {
    assert.deepEqual(cardSetupStep(status, "pm_1"), { action: "error" })
  }
})

test("a list row shows the upcoming run's date and told total, and no total when paused or canceled", () => {
  const upcomingRun = { ship_on: "2026-12-14", charge_on: "2026-12-13", status: "reminded", told_amount: 365.85, retry_on: null }
  const base = { next_ship_on: "2026-12-21", upcoming_run: upcomingRun }
  assert.deepEqual(listRow({ ...base, status: "active" }), { shipOn: "2026-12-14", total: 365.85, showTotal: true })
  assert.deepEqual(
    listRow({ ...base, status: "active", upcoming_run: { ...upcomingRun, told_amount: null } }),
    { shipOn: "2026-12-14", total: null, showTotal: true }
  )
  assert.deepEqual(listRow({ status: "active", next_ship_on: "2026-12-21", upcoming_run: null }), {
    shipOn: "2026-12-21",
    total: null,
    showTotal: true,
  })
  assert.deepEqual(
    listRow({ ...base, status: "active", upcoming_run: { ...upcomingRun, retry_on: "2026-12-16" } }),
    { shipOn: "2026-12-17", total: 365.85, showTotal: true }
  )
  assert.deepEqual(listRow({ ...base, status: "paused" }), { shipOn: null, total: null, showTotal: false })
  assert.deepEqual(listRow({ ...base, status: "canceled" }), { shipOn: null, total: null, showTotal: false })
})

test("says who paused the order, so a note never blames the buyer for a pause they did not make", () => {
  const pausedBy = (reason: string | null) =>
    editTarget(standing({ status: "paused", paused_reason: reason }), "2026-12-01")?.pausedBy
  assert.equal(pausedBy("buyer"), "you")
  assert.equal(pausedBy("admin"), "guirui")
  assert.equal(pausedBy("company_suspended"), "other")
  assert.equal(pausedBy("The card was declined twice."), "other")
  assert.equal(pausedBy(null), "other")
  assert.equal(editTarget(standing(), "2026-12-01")?.pausedBy, undefined)
})

test("names a variant only when the product title does not already say it", () => {
  assert.equal(variantLabel("01 Mist · 1 kg", "1 kg"), "01 Mist · 1 kg")
  assert.equal(variantLabel("01 Mist · 1 KG", "1 kg"), "01 Mist · 1 KG")
  assert.equal(variantLabel("01 Mist", "1 kg"), "01 Mist - 1 kg")
  assert.equal(variantLabel("01 Mist", "Default"), "01 Mist")
  assert.equal(variantLabel("01 Mist", null), "01 Mist")
  assert.equal(variantLabel("01 Mist", "  "), "01 Mist")
})

test("lists as past only shipments before today or that shipped, latest first", () => {
  const runs = [
    run({ id: "a", ship_on: "2026-11-02", status: "succeeded" }),
    run({ id: "b", ship_on: "2026-11-30", status: "skipped" }),
    run({ id: "c", ship_on: "2026-12-14", status: "skipped" }),
    run({ id: "d", ship_on: "2026-12-28", status: "held" }),
    run({ id: "e", ship_on: "2026-12-01", status: "succeeded" }),
    run({ id: "f", ship_on: "2026-12-14", status: "reminded" }),
    run({ id: "g", ship_on: "2026-11-16", status: "processing" }),
  ]
  assert.deepEqual(
    pastRuns(runs, "2026-12-01").map(({ id }) => id),
    ["e", "b", "a"]
  )
  assert.deepEqual(pastRuns(undefined, "2026-12-01"), [])
})

test("sends the shown total only when it is a real amount", () => {
  assert.equal(shownTotal(512.19), 512.19)
  assert.equal(shownTotal(0), 0)
  assert.equal(shownTotal(-1), null)
  assert.equal(shownTotal(Number.NaN), null)
  assert.equal(shownTotal(Number.POSITIVE_INFINITY), null)
  assert.equal(shownTotal(undefined), null)
})

test("a run with a retry date is charged on it and ships the day after", () => {
  assert.deepEqual(runDates(run()), { chargeOn: "2026-12-13", shipOn: "2026-12-14" })
  assert.deepEqual(runDates(run({ retry_on: "2026-12-31" })), { chargeOn: "2026-12-31", shipOn: "2027-01-01" })
  // A held run reminded again weeks after its own date.
  assert.deepEqual(runDates(run({ ship_on: "2026-11-10", charge_on: "2026-11-09", retry_on: "2026-12-03" })), {
    chargeOn: "2026-12-03",
    shipOn: "2026-12-04",
  })
})

test("says the card was declined only for a real second attempt", () => {
  assert.equal(retryNote(run({ retry_on: "2026-12-15", attempt: 2, status: "processing" })), "declined")
  assert.equal(retryNote(run({ retry_on: "2026-12-15", attempt: 1, status: "reminded" })), null)
  assert.equal(retryNote(run({ retry_on: "2026-12-15", attempt: 1, status: "processing" })), null)
  assert.equal(retryNote(run({ retry_on: "2026-12-15" })), null)
  assert.equal(retryNote(run({ attempt: 2 })), null)
})

test("finds the standing order created from a placed order", () => {
  const first = { id: "sord_1", source_order_id: "order_1" }
  const second = { id: "sord_2", source_order_id: "order_2" }
  assert.equal(standingOrderForOrder([first, second], "order_2"), second)
  assert.equal(standingOrderForOrder([first, second], "order_3"), null)
  assert.equal(standingOrderForOrder([], "order_1"), null)
  assert.equal(standingOrderForOrder([first], ""), null)
})

test("reads the confirmation next repeat ship date", () => {
  assert.equal(
    confirmationNextShipOn({
      status: "active",
      next_ship_on: "2027-02-03",
      upcoming_run: {
        ship_on: "2027-02-03",
        charge_on: "2027-02-02",
        retry_on: "2027-02-04",
        told_amount: 115,
      },
    }),
    "2027-02-05"
  )
  assert.equal(
    confirmationNextShipOn({
      status: "active",
      next_ship_on: "2027-02-03",
      upcoming_run: null,
    }),
    "2027-02-03"
  )
  assert.equal(
    confirmationNextShipOn({
      status: "paused",
      next_ship_on: "2027-02-03",
      upcoming_run: null,
    }),
    null
  )
  assert.equal(
    confirmationNextShipOn({
      status: "canceled",
      next_ship_on: "2027-02-03",
      upcoming_run: null,
    }),
    null
  )
})
