import { isPastLateLimit, nextStep, RUN_REASONS, type RunFacts } from "../run-plan"

const SHIP_ON = "2026-12-08"
const CHARGE_ON = "2026-12-07"

/** A run on its charge date that passes every check. */
const ready: RunFacts = {
  enabled: true,
  orderStatus: "active",
  companyStatus: "approved",
  today: CHARGE_ON,
  shipOn: SHIP_ON,
  skipNext: false,
  remindedAt: "2026-12-04T12:00:00.000Z",
  toldAmount: 100,
  total: 100,
  itemProblem: null,
  attempt: 1,
  retryOn: null,
  confirmedAttempt: 0,
  completionAttempts: 0,
  minutesSinceCompletion: null,
  cartId: null,
  orderIdForCart: null,
  intent: null,
}

const facts = (changes: Partial<RunFacts> = {}): RunFacts => ({ ...ready, ...changes })
const intent = (status: string, refunded = false) => ({ id: "pi_1", status, refunded })
const withCart = (changes: Partial<RunFacts> = {}) => facts({ cartId: "cart_1", ...changes })
const charged = (changes: Partial<RunFacts> = {}) =>
  withCart({ confirmedAttempt: 1, intent: intent("succeeded"), ...changes })

describe("nextStep before a payment exists", () => {
  it("creates the cart of a ready run", () => {
    expect(nextStep(facts())).toEqual({ do: "create_cart" })
    expect(nextStep(facts({ total: null }))).toEqual({ do: "create_cart" })
  })

  it("creates the payment once the cart exists", () => {
    expect(nextStep(withCart())).toEqual({ do: "create_intent" })
  })

  it("does nothing while the switch is off", () => {
    expect(nextStep(facts({ enabled: false }))).toEqual({ do: "nothing" })
    expect(nextStep(withCart({ enabled: false }))).toEqual({ do: "nothing" })
  })

  it.each(["paused", "canceled"])("does nothing for an order that is %s", (orderStatus) => {
    expect(nextStep(facts({ orderStatus }))).toEqual({ do: "nothing" })
  })

  it.each(["suspended", "pending", "rejected", null])("pauses when the company is %s", (companyStatus) => {
    expect(nextStep(facts({ companyStatus }))).toEqual({ do: "pause", reason: RUN_REASONS.company })
  })

  it("skips when the buyer asked to", () => {
    expect(nextStep(facts({ skipNext: true }))).toEqual({ do: "skip" })
    expect(nextStep(withCart({ skipNext: true }))).toEqual({ do: "skip" })
  })

  it("waits for the charge date", () => {
    expect(nextStep(facts({ today: "2026-12-06" }))).toEqual({ do: "nothing" })
    expect(nextStep(facts({ today: "2026-12-06", companyStatus: "suspended" }))).toEqual({ do: "nothing" })
    expect(nextStep(facts({ today: "2026-12-06", skipNext: true }))).toEqual({ do: "nothing" })
  })

  it("holds a run four days after its charge date, not three", () => {
    expect(nextStep(facts({ today: "2026-12-10" }))).toEqual({ do: "create_cart" })
    expect(nextStep(facts({ today: "2026-12-11" }))).toEqual({ do: "hold", reason: RUN_REASONS.late })
  })

  it("counts lateness from the retry date when one is set", () => {
    const retryOn = "2026-12-20"
    expect(nextStep(facts({ retryOn, today: "2026-12-19" }))).toEqual({ do: "nothing" })
    expect(nextStep(facts({ retryOn, today: retryOn }))).toEqual({ do: "create_cart" })
    expect(nextStep(facts({ retryOn, today: "2026-12-23" }))).toEqual({ do: "create_cart" })
    expect(nextStep(facts({ retryOn, today: "2026-12-24" }))).toEqual({
      do: "hold",
      reason: RUN_REASONS.late,
    })
  })

  it("holds a run with no reminder, or no amount told", () => {
    expect(nextStep(facts({ remindedAt: null }))).toEqual({ do: "hold", reason: RUN_REASONS.notReminded })
    expect(nextStep(facts({ toldAmount: null }))).toEqual({ do: "hold", reason: RUN_REASONS.notReminded })
  })

  it("holds a total one cent above the told amount, and allows a lower one", () => {
    expect(nextStep(facts({ total: 100.01 }))).toEqual({ do: "hold", reason: RUN_REASONS.overTold })
    expect(nextStep(withCart({ total: 100.01 }))).toEqual({ do: "hold", reason: RUN_REASONS.overTold })
    expect(nextStep(withCart({ total: 99.99 }))).toEqual({ do: "create_intent" })
    // Amounts are compared in cents, as they are charged.
    expect(nextStep(withCart({ toldAmount: 0.3, total: 0.1 + 0.2 }))).toEqual({ do: "create_intent" })
  })

  it("holds a run with an item problem, with that reason", () => {
    expect(nextStep(facts({ itemProblem: "There is not enough stock." }))).toEqual({
      do: "hold",
      reason: "There is not enough stock.",
    })
  })

  it("holds when the cart's total is not known", () => {
    expect(nextStep(withCart({ total: null }))).toEqual({ do: "hold", reason: RUN_REASONS.noTotal })
  })
})

describe("nextStep with an unconfirmed payment", () => {
  it.each(["requires_confirmation", "requires_payment_method", "requires_action"])(
    "confirms a payment that is %s and was not tried",
    (status) => {
      expect(nextStep(withCart({ intent: intent(status) }))).toEqual({ do: "confirm" })
    },
  )

  it.each(["requires_payment_method", "requires_action"])(
    "declines the first attempt that ended %s",
    (status) => {
      expect(nextStep(withCart({ confirmedAttempt: 1, intent: intent(status) }))).toEqual({ do: "declined" })
    },
  )

  // Stripe answered but never ran the confirm, for example because the key was
  // already used elsewhere. Trying again with a new key could charge twice.
  it("holds a payment that Stripe refused to confirm, instead of trying again", () => {
    expect(nextStep(withCart({ confirmedAttempt: 1, intent: intent("requires_confirmation") }))).toEqual({
      do: "hold",
      reason: RUN_REASONS.notConfirmed,
    })
  })

  it("pauses after the second declined attempt", () => {
    expect(
      nextStep(
        withCart({
          attempt: 2,
          confirmedAttempt: 2,
          retryOn: "2026-12-07",
          intent: intent("requires_payment_method"),
        }),
      ),
    ).toEqual({ do: "pause", reason: RUN_REASONS.declined })
  })

  describe("on the retry", () => {
    const retryOn = "2026-12-09"
    const retry = (changes: Partial<RunFacts> = {}) =>
      withCart({
        attempt: 2,
        confirmedAttempt: 1,
        retryOn,
        today: retryOn,
        intent: intent("requires_payment_method"),
        ...changes,
      })

    it("confirms when it is due", () => {
      expect(nextStep(retry())).toEqual({ do: "confirm" })
      expect(nextStep(retry({ today: "2026-12-12" }))).toEqual({ do: "confirm" })
    })

    it("waits until it is due", () => {
      expect(nextStep(retry({ today: "2026-12-08" }))).toEqual({ do: "nothing" })
    })

    it.each<[string, Partial<RunFacts>, ReturnType<typeof nextStep>]>([
      ["the switch is off", { enabled: false }, { do: "nothing" }],
      ["the company is suspended", { companyStatus: "suspended" }, { do: "pause", reason: RUN_REASONS.company }],
      ["it is four days late", { today: "2026-12-13" }, { do: "hold", reason: RUN_REASONS.late }],
      ["the total grew", { total: 100.01 }, { do: "hold", reason: RUN_REASONS.overTold }],
      ["an item sold out", { itemProblem: "stock" }, { do: "hold", reason: "stock" }],
      ["the order was paused", { orderStatus: "paused" }, { do: "skip" }],
      ["the order was canceled", { orderStatus: "canceled" }, { do: "skip" }],
    ])("does not confirm when %s", (_name, changes, step) => {
      expect(nextStep(retry(changes))).toEqual(step)
    })

    it("does not skip for a skip that was meant for the following run", () => {
      expect(nextStep(retry({ skipNext: true }))).toEqual({ do: "confirm" })
    })
  })

  it("checks the run again before a first confirm that was interrupted", () => {
    const pending = (changes: Partial<RunFacts>) =>
      withCart({ intent: intent("requires_confirmation"), ...changes })
    expect(nextStep(pending({ companyStatus: "suspended" }))).toEqual({
      do: "pause",
      reason: RUN_REASONS.company,
    })
    expect(nextStep(pending({ today: "2026-12-11" }))).toEqual({ do: "hold", reason: RUN_REASONS.late })
    expect(nextStep(pending({ orderStatus: "canceled" }))).toEqual({ do: "skip" })
    expect(nextStep(pending({ enabled: false }))).toEqual({ do: "nothing" })
  })

  describe("of an order that is no longer active", () => {
    it.each(["paused", "canceled"])("ends a %s order's run that has a cart and no payment", (orderStatus) => {
      expect(nextStep(withCart({ orderStatus }))).toEqual({ do: "skip" })
      // Before its charge date too: nothing is waited for.
      expect(nextStep(withCart({ orderStatus, today: "2026-12-01" }))).toEqual({ do: "skip" })
    })

    it.each(["requires_payment_method", "requires_action", "requires_confirmation", "canceled"])(
      "ends a run whose payment is %s after a confirm, instead of retrying or holding it",
      (status) => {
        const declined = withCart({ orderStatus: "paused", confirmedAttempt: 1, intent: intent(status) })
        expect(nextStep(declined)).toEqual({ do: "skip" })
        expect(nextStep({ ...declined, attempt: 2, retryOn: "2026-12-09" })).toEqual({ do: "skip" })
      },
    )

    it("leaves a run nothing started on to the pause, and a processing or taken payment to settle", () => {
      expect(nextStep(facts({ orderStatus: "paused" }))).toEqual({ do: "nothing" })
      expect(nextStep(withCart({ orderStatus: "paused", intent: intent("processing") }))).toEqual({ do: "nothing" })
      expect(nextStep(charged({ orderStatus: "paused" }))).toEqual({ do: "complete" })
    })

    it("does nothing while the switch is off", () => {
      expect(nextStep(withCart({ orderStatus: "paused", enabled: false }))).toEqual({ do: "nothing" })
    })
  })

  it("waits while the payment is processing, whatever changed since", () => {
    const processing = intent("processing")
    expect(nextStep(withCart({ intent: processing }))).toEqual({ do: "nothing" })
    expect(
      nextStep(
        withCart({ intent: processing, companyStatus: "suspended", today: "2027-01-01", orderStatus: "canceled" }),
      ),
    ).toEqual({ do: "nothing" })
  })

  it("holds when the payment was canceled", () => {
    expect(nextStep(withCart({ intent: intent("canceled") }))).toEqual({
      do: "hold",
      reason: RUN_REASONS.paymentCanceled,
    })
  })

  it("asks for attention on a payment status it does not know", () => {
    expect(nextStep(withCart({ intent: intent("requires_capture") }))).toEqual({
      do: "needs_attention",
      reason: RUN_REASONS.unknownPayment,
    })
  })
})

describe("nextStep with money taken", () => {
  it("completes the cart", () => {
    expect(nextStep(charged())).toEqual({ do: "complete" })
  })

  it("waits ten minutes, completes again, waits ten minutes, then refunds", () => {
    const after = (completionAttempts: number, minutesSinceCompletion: number) =>
      nextStep(charged({ completionAttempts, minutesSinceCompletion }))
    expect(after(1, 3)).toEqual({ do: "nothing" })
    expect(after(1, 9.9)).toEqual({ do: "nothing" })
    expect(after(1, 10)).toEqual({ do: "complete" })
    expect(after(1, 11)).toEqual({ do: "complete" })
    expect(after(2, 3)).toEqual({ do: "nothing" })
    expect(after(2, 11)).toEqual({ do: "refund" })
  })

  it("repeats an interrupted refund", () => {
    expect(nextStep(charged({ completionAttempts: 3, minutesSinceCompletion: 25 }))).toEqual({ do: "refund" })
  })

  it.each<[string, Partial<RunFacts>]>([
    ["the switch is off", { enabled: false }],
    ["the order was canceled", { orderStatus: "canceled" }],
    ["the order was paused", { orderStatus: "paused" }],
    ["the company was suspended", { companyStatus: "suspended" }],
    ["it is weeks late", { today: "2027-02-01" }],
    ["a skip was asked for", { skipNext: true }],
    ["the total changed", { total: 500 }],
    ["an item sold out", { itemProblem: "stock" }],
  ])("settles a charge even when %s", (_name, changes) => {
    expect(nextStep(charged(changes))).toEqual({ do: "complete" })
    expect(
      nextStep(charged({ ...changes, completionAttempts: 2, minutesSinceCompletion: 11 })),
    ).toEqual({ do: "refund" })
  })

  it("never completes a refunded payment", () => {
    const refunded = { do: "needs_attention", reason: RUN_REASONS.refunded }
    expect(nextStep(charged({ intent: intent("succeeded", true) }))).toEqual(refunded)
    expect(nextStep(charged({ intent: intent("succeeded", true), enabled: false }))).toEqual(refunded)
  })

  it("adopts an existing order before anything else", () => {
    const adopt = { do: "adopt_order", orderId: "order_1" }
    expect(nextStep(charged({ orderIdForCart: "order_1" }))).toEqual(adopt)
    expect(nextStep(charged({ orderIdForCart: "order_1", enabled: false }))).toEqual(adopt)
    expect(nextStep(charged({ orderIdForCart: "order_1", intent: intent("succeeded", true) }))).toEqual(adopt)
    expect(nextStep(withCart({ orderIdForCart: "order_1", orderStatus: "canceled" }))).toEqual(adopt)
  })
})

describe("isPastLateLimit", () => {
  it("counts three days from the charge date, or from the retry date", () => {
    expect(isPastLateLimit({ shipOn: SHIP_ON, retryOn: null, today: "2026-12-10" })).toBe(false)
    expect(isPastLateLimit({ shipOn: SHIP_ON, retryOn: null, today: "2026-12-11" })).toBe(true)
    expect(isPastLateLimit({ shipOn: SHIP_ON, retryOn: "2026-12-20", today: "2026-12-23" })).toBe(false)
    expect(isPastLateLimit({ shipOn: SHIP_ON, retryOn: "2026-12-20", today: "2026-12-24" })).toBe(true)
  })
})
