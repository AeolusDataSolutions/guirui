import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { addDays, todayIn } from "../../../src/utils/standing-order/dates"
import { processDueRuns } from "../../../src/workflows/standing-order/process-due-runs"
import { retryHeldRun } from "../../../src/workflows/standing-order/retry-run"
import { adminStandingOrders } from "../../utils/admin-standing-orders"
import { STRIPE_CUSTOMER, STRIPE_PROVIDER } from "../../utils/fake-stripe"
import { TOTAL } from "../../utils/standing-order-world"
import { buildStoreWorld, fromToday, noonOn, upcoming, type StoreWorld } from "../../utils/store-standing-orders"

jest.setTimeout(240 * 1000)

/** What a run held for a reason looks like, with the leftovers of its failed tries. Its told lines are set once the world exists. */
let HELD: Record<string, unknown> = {}
const heldRun = (toldLines: unknown) => ({
  told_lines: toldLines,
  status: "held",
  last_error: "There is not enough stock.",
  attempt: 2,
  confirmed_attempt: 1,
  completion_attempts: 1,
  cart_id: "cart_old",
  payment_session_id: "payses_old",
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let t: StoreWorld
    const admin = adminStandingOrders(api)
    const retry = (runId: string) => admin.post(`/runs/${runId}/retry`)
    const today = () => todayIn(new Date())

    beforeAll(async () => {
      t = await buildStoreWorld({ api, container: getContainer() })
      HELD = heldRun([{ variant_id: t.s.w.wholesale.variantId, quantity: 5, unit: 73.17 }])
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      t.stripe.reset()
      t.s.restore()
    })
    afterEach(async () => {
      // A run that was tried again would be taken by the next test's job.
      const waiting = await t.s.service.listStandingOrderRuns({ status: "reminded" } as never)
      for (const { id, retry_on } of waiting) {
        if (retry_on) {
          await t.s.service.updateStandingOrderRuns({ id, status: "skipped" })
        }
      }
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    /** The answer is a refusal with this message and the run is as it was. */
    const expectRefused = async (runId: string, message: RegExp, status = 409) => {
      const before = await t.s.run(runId)
      const answer = await retry(runId)
      expect(answer.status).toBe(status)
      expect(answer.data.message).toMatch(message)
      expect(await t.s.run(runId)).toEqual(before)
    }

    describe("a held run that can be tried again", () => {
      it("goes back to reminded for today, with nothing of its failed tries, and places no order itself", async () => {
        const { runId } = await t.createUpcoming({}, HELD)
        const answer = await retry(runId)
        expect(answer.status).toBe(200)
        expect(answer.data.standing_order.runs.find(({ id }: { id: string }) => id === runId)).toMatchObject({
          status: "reminded",
          retry_on: today(),
          last_error: null,
        })
        expect(await t.s.run(runId)).toMatchObject({
          status: "reminded",
          retry_on: today(),
          cart_id: null,
          payment_session_id: null,
          payment_intent_id: null,
          confirmed_attempt: 0,
          attempt: 1,
          completion_attempts: 0,
          last_error: null,
          told_amount: TOTAL,
        })
        // The server only resets the run: no cart, no payment, no order.
        expect(await t.s.placed(runId)).toHaveLength(0)
        expect(await t.s.carts(runId)).toHaveLength(0)
        expect(t.stripe.requests).toEqual([])
      })

      it("is placed by the job: one order, and not a second time", async () => {
        const { orderId, runId } = await t.createUpcoming({}, HELD)
        expect((await retry(runId)).status).toBe(200)
        expect(await t.s.placed(runId)).toHaveLength(0)

        await processDueRuns(getContainer())
        const placed = await t.s.placed(runId)
        expect(placed).toHaveLength(1)
        expect(await t.s.run(runId)).toMatchObject({ status: "succeeded", order_id: placed[0].id })

        await processDueRuns(getContainer())
        expect(await t.s.placed(runId)).toHaveLength(1)
        // Tried twice: the run is no longer held.
        expect((await retry(runId)).status).toBe(409)
        expect((await t.s.order(orderId)).status).toBe("active")
      })

      it("is allowed with the same total as the reminder, and refused the moment it is above it", async () => {
        const same = await t.createUpcoming({}, HELD)
        expect((await retry(same.runId)).status).toBe(200)
        const above = await t.createUpcoming({}, { ...HELD, told_amount: TOTAL - 0.01 })
        await expectRefused(above.runId, /more than the amount in the reminder/)
      })
    })

    describe("refusals", () => {
      it("a run that is not held", async () => {
        for (const status of ["scheduled", "reminded", "processing", "succeeded", "skipped", "failed", "needs_attention"]) {
          const { runId } = await t.createUpcoming({}, { status })
          await expectRefused(runId, /Only a held run/)
        }
        expect((await retry("sorun_missing")).status).toBe(404)
      })

      it("a run that has a payment", async () => {
        const { runId } = await t.createUpcoming({}, { ...HELD, payment_intent_id: "pi_made" })
        await expectRefused(runId, /payment/)
      })


      it("a paused or canceled standing order, and a business that is not approved", async () => {
        const paused = await t.createUpcoming({ status: "paused" }, HELD)
        await expectRefused(paused.runId, /active/)
        const canceled = await t.createUpcoming({ status: "canceled", next_ship_on: null }, HELD)
        await expectRefused(canceled.runId, /active/)
        const { runId } = await t.createUpcoming({}, HELD)
        await t.s.setCompany("suspended")
        try {
          await expectRefused(runId, /not approved/)
        } finally {
          await t.s.setCompany("approved")
        }
      })

      it("an item that cannot ship now", async () => {
        const { runId } = await t.createUpcoming(
          {},
          { ...HELD, told_lines: [{ variant_id: t.sampleVariantId, quantity: 1, unit: 0 }] },
          [{ variant_id: t.sampleVariantId, quantity: 1 }],
        )
        await expectRefused(runId, /not for sale to wholesale buyers/)
      })

      it("the switch being off", async () => {
        const { runId } = await t.createUpcoming({}, HELD)
        process.env.STANDING_ORDERS_ENABLED = "false"
        await expectRefused(runId, /turned off/)
      })
    })

    describe("a run held before its buyer was reminded", () => {
      const NEVER_TOLD = { told_amount: null, told_lines: null, reminded_at: null }
      const remindedNames = (orderId: string) =>
        t.s.events(orderId).filter(({ name }) => name === "standing_order.reminder")

      it.each([
        ["no amount told", NEVER_TOLD],
        ["no reminder sent", { reminded_at: null }],
      ])("with %s is reminded now and charged two days later", async (_name, never) => {
        const { orderId, runId } = await t.createUpcoming({}, { ...HELD, ...never })
        const answer = await retry(runId)
        expect(answer.status).toBe(200)
        const run = await t.s.run(runId)
        expect(run).toMatchObject({
          status: "reminded",
          retry_on: fromToday(2),
          cart_id: null,
          payment_session_id: null,
          attempt: 1,
          confirmed_attempt: 0,
          last_error: null,
          told_lines: [{ variant_id: t.s.w.wholesale.variantId, quantity: 5, unit: 73.17 }],
        })
        expect(Number(run.told_amount)).toBe(TOTAL)
        expect(run.reminded_at).not.toBeNull()
        expect(remindedNames(orderId).map(({ data }) => data.run_id)).toEqual([runId])

        // Not before the buyer has had notice.
        await processDueRuns(getContainer(), () => noonOn(fromToday(1)))
        expect(await t.s.placed(runId)).toHaveLength(0)
        expect((await t.s.run(runId)).status).toBe("reminded")
        await processDueRuns(getContainer(), () => noonOn(fromToday(2)))
        expect(await t.s.placed(runId)).toHaveLength(1)
        expect((await t.s.run(runId)).status).toBe("succeeded")
      })

      it("keeps the other refusals: an item that cannot ship, a paused order, the next run", async () => {
        const unsellable = await t.createUpcoming(
          {},
          { ...HELD, ...NEVER_TOLD },
          [{ variant_id: t.sampleVariantId, quantity: 1 }],
        )
        await expectRefused(unsellable.runId, /not for sale to wholesale buyers/)
        const paused = await t.createUpcoming({ status: "paused" }, { ...HELD, ...NEVER_TOLD })
        await expectRefused(paused.runId, /active/)
        const made = await t.createUpcoming({}, { ...HELD, ...NEVER_TOLD, ship_on: fromToday(-5) })
        await t.s.service.createStandingOrderRuns({ standing_order_id: made.orderId, ship_on: upcoming().shipOn, status: "reminded" })
        await expectRefused(made.runId, /next shipment/)
        expect(remindedNames(made.orderId)).toEqual([])
      })

      it("is left as it was when the reminder cannot be announced", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { ...HELD, ...NEVER_TOLD })
        const bus = getContainer().resolve(Modules.EVENT_BUS) as any
        const emit = bus.emit
        bus.emit = async (message: { name?: string }, ...rest: unknown[]) => {
          if (message?.name === "standing_order.reminder") {
            throw new Error("event bus is down")
          }
          return emit.call(bus, message, ...rest)
        }
        const { updated_at: _before, ...before } = await t.s.run(runId)
        try {
          const answer = await retry(runId)
          expect(answer.status).toBe(409)
          expect(answer.data.message).toMatch(/reminder could not be sent/)
        } finally {
          bus.emit = emit
        }
        // Put back as it was: still held, never told, so never charged.
        const { updated_at: _after, ...after } = await t.s.run(runId)
        expect(after).toEqual(before)
        expect(remindedNames(orderId)).toEqual([])
      })
    })

    describe("beside the order's next run", () => {
      /** A held run that ended days ago, and the order's next run at `shipOn`. */
      const withNext = async (shipOn: string, status: string, held: Record<string, unknown> = {}) => {
        const made = await t.createUpcoming({}, { ...HELD, ship_on: fromToday(-5), ...held })
        const next = await t.s.service.createStandingOrderRuns({
          standing_order_id: made.orderId,
          ship_on: shipOn,
          status,
        })
        return { ...made, nextId: next.id as string }
      }

      it("is refused while the next run is reminded or inside its reminder window", async () => {
        const reminded = await withNext(upcoming().shipOn, "reminded")
        await expectRefused(reminded.runId, /next shipment/)
        const near = await withNext(fromToday(4), "scheduled")
        await expectRefused(near.runId, /next shipment/)
        const far = await withNext(fromToday(5), "scheduled")
        expect((await retry(far.runId)).status).toBe(200)
      })

      it("never keeps the buyer from skipping or editing the next run", async () => {
        const { orderId, runId, nextId } = await withNext(upcoming().shipOn, "scheduled")
        expect((await retry(runId)).status).toBe(200)
        await t.s.service.updateStandingOrderRuns({ id: nextId, status: "reminded", reminded_at: new Date(), told_amount: TOTAL })

        const items = [{ variant_id: t.s.w.wholesale.variantId, quantity: 7 }]
        expect((await t.post(`/${orderId}`, { items, expected_total: 512.19 })).status).toBe(200)
        expect(Number((await t.s.run(nextId)).told_amount)).not.toBe(TOTAL)
        expect(await t.s.run(runId)).toMatchObject({ status: "reminded", told_amount: TOTAL })

        expect((await t.post(`/${orderId}/skip`)).status).toBe(200)
        expect((await t.s.run(nextId)).status).toBe("skipped")
        expect((await t.s.run(runId)).status).toBe("reminded")
      })

      it("is charged alone by one pass of the job", async () => {
        const { runId, nextId } = await withNext(addDays(upcoming().shipOn, 7), "scheduled")
        expect((await retry(runId)).status).toBe(200)
        await processDueRuns(getContainer())
        expect(await t.s.placed(runId)).toHaveLength(1)
        expect(await t.s.placed(nextId)).toHaveLength(0)
        expect((await t.s.run(nextId)).status).toBe("scheduled")
      })
    })

    describe("what the run was told", () => {
      it("is refused when the run has no told lines", async () => {
        const { runId } = await t.createUpcoming({}, { ...HELD, told_lines: null })
        await expectRefused(runId, /told/)
      })

      it("is priced for today, the day the job charges it", async () => {
        const items = [{ variant_id: t.s.w.wholesale.variantId, quantity: 5, held_amount: 70, held_until: fromToday(3) }]
        const told = [{ variant_id: t.s.w.wholesale.variantId, quantity: 5, unit: 70 }]
        const { runId } = await t.createUpcoming({}, { ...HELD, told_amount: 355, told_lines: told }, items)
        // The hold ends before the next shipment's charge day, but not today.
        expect((await retry(runId)).status).toBe(200)
      })
    })

    describe("payments at Stripe", () => {
      const create = (changes: Record<string, unknown> = {}) =>
        t.createUpcoming({ provider_id: STRIPE_PROVIDER, payment_method_id: "pm_good", ...changes }, HELD)
      const intentFor = (runId: string, status = "requires_confirmation") => {
        const intent = t.stripe.createIntent({
          amount: Math.round(TOTAL * 100),
          currency: "usd",
          customer: STRIPE_CUSTOMER,
          payment_method: "pm_good",
          metadata: { standing_order_run_id: runId, session_id: "payses_old" },
        })
        t.stripe.intents.set(intent.id, { ...intent, status })
        return intent.id
      }
      const retryNow = (runId: string) => retryHeldRun(getContainer(), runId, { deps: t.stripe.deps })

      it("cancels the unfinished payments of the run, then resets it", async () => {
        const { runId } = await create()
        const open = intentFor(runId)
        const done = intentFor(runId, "canceled")
        const elsewhere = t.stripe.createIntent({
          amount: 100,
          currency: "usd",
          customer: STRIPE_CUSTOMER,
          payment_method: null,
          metadata: { standing_order_run_id: "sorun_other" },
        }).id
        await retryNow(runId)
        expect(t.stripe.canceled).toEqual([open])
        expect(t.stripe.intents.get(open)!.status).toBe("canceled")
        expect(t.stripe.intents.get(done)!.status).toBe("canceled")
        expect(t.stripe.intents.get(elsewhere)!.status).not.toBe("canceled")
        expect(await t.s.run(runId)).toMatchObject({ status: "reminded", retry_on: today(), cart_id: null })
      })

      it.each(["succeeded", "processing", "requires_capture"])(
        "leaves the run when a payment is %s: it needs the owner",
        async (status) => {
          const { runId } = await create()
          const open = intentFor(runId)
          intentFor(runId, status)
          const before = await t.s.run(runId)
          await expect(retryNow(runId)).rejects.toThrow(/payment/)
          expect(await t.s.run(runId)).toEqual(before)
          // Nothing is canceled before the run is known to be safe to reset.
          expect(t.stripe.canceled).toEqual([])
          expect(t.stripe.intents.get(open)!.status).toBe("requires_confirmation")
        },
      )

      it("leaves the run when Stripe cannot be asked", async () => {
        const { runId } = await create()
        t.stripe.before = () => ({ ok: false, status: 503, text: async () => "{}" })
        const before = await t.s.run(runId)
        await expect(retryNow(runId)).rejects.toThrow(/Stripe/)
        expect(await t.s.run(runId)).toEqual(before)
      })

      it("asks nothing of Stripe for a run that was not paid by card", async () => {
        const { runId } = await t.createUpcoming({}, HELD)
        expect((await retry(runId)).status).toBe(200)
        expect(t.stripe.requests).toEqual([])
      })
    })
  },
})
