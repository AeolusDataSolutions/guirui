import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { RUN_REASONS } from "../../../src/utils/standing-order/run-plan"
import { cancelByBuyer, pauseByBuyer, REFUSALS, resumeByBuyer } from "../../../src/workflows/standing-order/change"
import { CHARGE_PROBLEMS } from "../../../src/workflows/standing-order/run-facts"
import { adminHeaders } from "../../utils/admin"
import { FakeStripe, installFakeStripe, STRIPE_PROVIDER } from "../../utils/fake-stripe"
import {
  buildStandingOrderWorld,
  daysLater,
  minutesLater,
  TOTAL,
  NEXT_SHIP_ON,
  type StandingOrderWorld,
} from "../../utils/standing-order-world"
import { stripeRunTools } from "../../utils/stripe-run-tools"

jest.setTimeout(240 * 1000)

const RETRY_ON = "2027-01-13"
const CENTS = Math.round(TOTAL * 100)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const stripe = new FakeStripe()
    let s: StandingOrderWorld
    const container = () => getContainer()
    const tools = stripeRunTools(container, stripe, () => s)
    const { run, create, nextRuns, names, useCard, onlyIntent, die, expectOneOrder, expectNothingCharged } = tools

    beforeAll(async () => {
      s = await buildStandingOrderWorld({ api, adminHeaders, container: container() })
      await installFakeStripe(container(), stripe, {
        regionId: s.w.regionId,
        customerId: s.buyer.customerId,
      })
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      stripe.reset()
      s.restore()
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    describe("a declined card", () => {
      const declined = async (card = "pm_bad") => {
        const made = await create({ payment_method_id: card })
        expect(await run(made.runId)).toBe("declined")
        return made
      }

      it.each(["pm_bad", "pm_3ds"])("is tried again in two days (%s)", async (card) => {
        const { orderId, runId } = await declined(card)
        expect(await s.run(runId)).toMatchObject({
          status: "processing",
          attempt: 2,
          confirmed_attempt: 1,
          retry_on: RETRY_ON,
        })
        expect(names(orderId)).toEqual(["payment_failed"])
        expect(await run(runId, minutesLater(15))).toBe("nothing")
        expect(await run(runId, daysLater(1))).toBe("nothing")
        expect(stripe.confirms()).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([])
      })

      it("pauses the order the second time, and cancels the payment", async () => {
        const { orderId, runId } = await declined()
        expect(await run(runId, daysLater(2))).toBe("pause")
        expect(stripe.confirmKeys).toEqual([1, 2].map((attempt) => `standing-order-run-${runId}-${attempt}`))
        expect(await s.run(runId)).toMatchObject({ status: "failed", last_error: RUN_REASONS.declined })
        expect(await s.order(orderId)).toMatchObject({ status: "paused", paused_reason: RUN_REASONS.declined })
        expect(onlyIntent().status).toBe("canceled")
        expect((await s.run(runId)).payment_intent_id).toBe(onlyIntent().id)
        expect(names(orderId)).toEqual(["payment_failed", "paused"])
        expect(await nextRuns(orderId)).toEqual([])
        expect(await run(runId, daysLater(3))).toBe("nothing")
        await expectNothingCharged(runId)
      })

      it("is charged on a card that replaced it, on the same payment", async () => {
        const { orderId, runId } = await declined()
        await useCard(orderId, "pm_good")
        expect(await run(runId, daysLater(2))).toBe("adopt_order")
        expect(stripe.charges).toEqual([onlyIntent().id])
        expect(onlyIntent().payment_method).toBe("pm_good")
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await s.carts(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([NEXT_SHIP_ON])
      })

      it("is not charged on a replacement that belongs to another customer", async () => {
        const { orderId, runId } = await declined()
        await useCard(orderId, "pm_other")
        expect(await run(runId, daysLater(2))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(CHARGE_PROBLEMS.card)
        expect(stripe.confirms()).toHaveLength(1)
        expect(onlyIntent().status).toBe("canceled")
      })

      it.each([
        ["after the answer, before it was stored", "confirmed_attempt"],
        ["before the retry was planned", "retry_on"],
      ])("is not tried a second time after a crash %s", async (_name, field) => {
        const { orderId, runId } = await create({ payment_method_id: "pm_bad" })
        s.dieWriting(field)
        await expect(run(runId)).rejects.toThrow(/died/)
        expect(await run(runId, minutesLater(15))).toBe("declined")
        expect(await s.run(runId)).toMatchObject({ attempt: 2, confirmed_attempt: 1, retry_on: RETRY_ON })
        expect(new Set(stripe.confirmKeys)).toEqual(new Set([`standing-order-run-${runId}-1`]))
        expect(names(orderId)).toEqual(["payment_failed"])
      })

      it("is counted as late from the retry date", async () => {
        const { runId } = await declined()
        await useCard((await s.run(runId)).standing_order_id, "pm_good")
        expect(await run(runId, daysLater(6))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(RUN_REASONS.late)
        await expectNothingCharged(runId)
        expect(onlyIntent().status).toBe("canceled")
      })

      const beforeRetry: [string, (made: { orderId: string; runId: string }) => Promise<unknown>, string, string][] = [
        ["the company was suspended", () => s.setCompany("suspended"), "pause", "held"],
        ["the told amount is lower now", ({ runId }) => s.service.updateStandingOrderRuns({ id: runId, told_amount: 1 }), "hold", "held"],
        [
          "the order was canceled",
          ({ orderId }) => s.service.updateStandingOrders({ id: orderId, status: "canceled" }),
          "skip",
          "skipped",
        ],
        [
          "the order was paused",
          ({ orderId }) => s.service.updateStandingOrders({ id: orderId, status: "paused" }),
          "skip",
          "skipped",
        ],
        [
          "an item is no longer sold",
          async () => {
            const { data } = await s.query.graph({
              entity: "product_variant",
              fields: ["product.id"],
              filters: { id: s.w.wholesale.variantId },
            })
            await api.post(`/admin/products/${(data[0] as any).product.id}`, { status: "draft" }, adminHeaders)
          },
          "hold",
          "held",
        ],
      ]
      it.each(beforeRetry)("is not charged when %s before the retry", async (_name, change, step, status) => {
        const made = await declined()
        await useCard(made.orderId, "pm_good")
        await change(made)
        expect(await run(made.runId, daysLater(2))).toBe(step)
        expect((await s.run(made.runId)).status).toBe(status)
        expect(onlyIntent().status).toBe("canceled")
        await expectNothingCharged(made.runId)
      })

      it("is not charged a total that changed since the payment was made", async () => {
        const { orderId, runId } = await declined()
        await useCard(orderId, "pm_good")
        // Lower than told, so only the amount of the payment differs.
        const intent = onlyIntent()
        stripe.intents.set(intent.id, { ...intent, amount: CENTS - 1 })
        expect(await run(runId, daysLater(2))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(CHARGE_PROBLEMS.totalChanged)
        await expectNothingCharged(runId)
      })

      it("charges the items of its cart when the order was edited before the retry", async () => {
        const { orderId, runId } = await declined()
        await useCard(orderId, "pm_good")
        // An item that could not even be sold, for the following run.
        const [item] = (await s.order(orderId)).items
        await s.service.updateStandingOrderItems({ id: item.id, variant_id: s.w.retail.variantId })
        expect(await run(runId, daysLater(2))).toBe("adopt_order")
        expect(Number((await s.placed(runId))[0].total)).toBe(TOTAL)
      })

      it("is not charged while the switch is off", async () => {
        const { orderId, runId } = await declined()
        await useCard(orderId, "pm_good")
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect(await run(runId, daysLater(2))).toBe("nothing")
        expect(stripe.confirms()).toHaveLength(1)
        expect((await s.run(runId)).status).toBe("processing")
      })
    })

    describe("a run being charged when the buyer pauses", () => {
      /** Declined once, then paused by the buyer while it waits for its retry. */
      const pausedMidway = async () => {
        const made = await create({ payment_method_id: "pm_bad" })
        expect(await run(made.runId)).toBe("declined")
        await useCard(made.orderId, "pm_good")
        await pauseByBuyer(container(), made.orderId, minutesLater(5))
        expect((await s.run(made.runId)).status).toBe("processing")
        return made
      }
      const resumeLater = (orderId: string) => resumeByBuyer(container(), orderId, daysLater(1))

      it("is ended by the next job, before its retry date, with its payment canceled", async () => {
        const { orderId, runId } = await pausedMidway()
        expect(await run(runId, minutesLater(15))).toBe("skip")
        expect((await s.run(runId)).status).toBe("skipped")
        expect(onlyIntent().status).toBe("canceled")
        expect(await run(runId, daysLater(2))).toBe("nothing")
        expect(stripe.confirms()).toHaveLength(1)
        await expectNothingCharged(runId)
        expect(await nextRuns(orderId)).toEqual([])
      })

      it("cannot be resumed until the job has ended it, then charges only the new run", async () => {
        const { orderId, runId } = await pausedMidway()
        await expect(resumeLater(orderId)).rejects.toThrow(REFUSALS.stillCharging)
        expect((await s.order(orderId)).status).toBe("paused")

        expect(await run(runId, minutesLater(15))).toBe("skip")
        await resumeLater(orderId)
        const [next] = (await s.order(orderId)).runs.filter(({ id }: { id: string }) => id !== runId)
        expect(next).toMatchObject({ ship_on: "2027-01-19", status: "scheduled" })
        await s.service.updateStandingOrderRuns({ id: next.id, status: "reminded", reminded_at: new Date(), told_amount: TOTAL })

        expect(await run(runId, daysLater(2))).toBe("nothing")
        expect(await run(next.id, daysLater(7))).toBe("adopt_order")
        const newIntent = (await s.run(next.id)).payment_intent_id
        expect(stripe.charges).toEqual([newIntent])
        expect(stripe.intents.get((await s.run(runId)).payment_intent_id)!.status).toBe("canceled")
        expect(await s.placed(runId)).toHaveLength(0)
        expect(await s.placed(next.id)).toHaveLength(1)
      })

      it("is ended the same way when the order is canceled", async () => {
        const { orderId, runId } = await pausedMidway()
        await cancelByBuyer(container(), orderId, minutesLater(10))
        expect(await run(runId, minutesLater(15))).toBe("skip")
        expect(onlyIntent().status).toBe("canceled")
        await expectNothingCharged(runId)
      })
    })

    describe("leftovers", () => {
      /** A run stopped with an unconfirmed payment. */
      const unconfirmed = async () => {
        const made = await create()
        die("before", /^POST confirm/)
        await expect(run(made.runId)).rejects.toThrow()
        return made
      }

      it("cancels the payment of a run that is held before its first charge", async () => {
        const { orderId, runId } = await unconfirmed()
        expect(await run(runId, daysLater(4))).toBe("hold")
        expect(onlyIntent().status).toBe("canceled")
        expect(await s.run(runId)).toMatchObject({ status: "held", payment_intent_id: onlyIntent().id })
        expect(names(orderId)).toEqual(["held"])
        await expectNothingCharged(runId)
      })

      it("cancels a payment whose id was never stored", async () => {
        const { runId } = await create()
        s.dieWriting("payment_intent_id")
        await expect(run(runId)).rejects.toThrow(/died/)
        expect(await run(runId, daysLater(4))).toBe("hold")
        expect(onlyIntent().status).toBe("canceled")
        expect((await s.run(runId)).payment_intent_id).toBe(onlyIntent().id)
      })

      it("holds nothing when the payment succeeds at that moment: the order is placed", async () => {
        const { orderId, runId } = await unconfirmed()
        const { id } = onlyIntent()
        // A confirm sent earlier lands between the decision and the cancel.
        let reads = 0
        stripe.before = (request) => {
          reads += request === `GET read ${id}` ? 1 : 0
          if (reads === 2) {
            stripe.before = null
            stripe.settle(id)
          }
          return null
        }
        expect(await run(runId, daysLater(4))).toBe("adopt_order")
        expect(stripe.canceled).toEqual([])
        await expectOneOrder(runId, orderId)
      })

      it("stays as it is when the cancel gets no answer, and ends the next time", async () => {
        const { orderId, runId } = await unconfirmed()
        await s.setCompany("suspended")
        die("after", /^POST cancel/)
        await expect(run(runId, minutesLater(15))).rejects.toThrow(/no answer/)
        expect((await s.run(runId)).status).toBe("processing")
        // The cancel went through: the run ends on the canceled payment.
        expect(await run(runId, minutesLater(30))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(RUN_REASONS.paymentCanceled)
        expect(stripe.canceled).toHaveLength(1)
        expect(names(orderId)).toEqual(["held"])
      })

      it("is ended with a notice when the cancel gets no answer past the late limit", async () => {
        const { orderId, runId } = await unconfirmed()
        stripe.before = (request) => (request.startsWith("POST cancel") ? { ok: false, status: 503, text: async () => "{}" } : null)
        expect(await run(runId, daysLater(4))).toBe("needs_attention")
        expect(names(orderId)).toEqual(["needs_attention"])
        await expectNothingCharged(runId)
      })

      it("ends the run when Stripe refuses the cancel for good", async () => {
        const { orderId, runId } = await unconfirmed()
        stripe.before = (request) =>
          request.startsWith("POST cancel") ? { ok: false, status: 403, text: async () => "{}" } : null
        expect(await run(runId, daysLater(4))).toBe("hold")
        expect(names(orderId)).toEqual(["held"])
        await expectNothingCharged(runId)
      })

      it("cancels a payment that was made but never reached the run or its session", async () => {
        const { runId } = await create()
        s.dieWriting("payment_intent_id")
        await expect(run(runId)).rejects.toThrow(/died/)
        const pg = container().resolve(ContainerRegistrationKeys.PG_CONNECTION)
        await pg.raw("update payment_session set data = '{}'::jsonb where provider_id = ?", [STRIPE_PROVIDER])
        await s.setCompany("suspended")
        expect(await run(runId, minutesLater(15))).toBe("pause")
        expect(onlyIntent().status).toBe("canceled")
      })

      it("never adopts the payment of an earlier cart of the same run", async () => {
        const { orderId, runId } = await create()
        s.dieWriting("payment_intent_id")
        await expect(run(runId)).rejects.toThrow(/died/)
        const earlier = onlyIntent().id
        // The run starts over with a new cart, as when an admin tries a held run again.
        await s.service.updateStandingOrderRuns({
          id: runId,
          status: "reminded",
          cart_id: null,
          payment_session_id: null,
        })
        expect(await run(runId)).toBe("adopt_order")
        const { payment_intent_id } = await s.run(runId)
        expect(payment_intent_id).not.toBe(earlier)
        expect(stripe.intents.get(earlier)!.status).toBe("canceled")
        expect(stripe.charges).toEqual([payment_intent_id])
        await expectOneOrder(runId, orderId)
      })

      it("holds a run whose payment was canceled at Stripe", async () => {
        const { runId } = await unconfirmed()
        const intent = onlyIntent()
        stripe.intents.set(intent.id, { ...intent, status: "canceled" })
        expect(await run(runId, minutesLater(15))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(RUN_REASONS.paymentCanceled)
      })
    })
  },
})
