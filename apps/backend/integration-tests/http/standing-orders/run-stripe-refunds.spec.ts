import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { RUN_REASONS } from "../../../src/utils/standing-order/run-plan"
import { adminHeaders } from "../../utils/admin"
import { FakeStripe, installFakeStripe } from "../../utils/fake-stripe"
import {
  buildStandingOrderWorld,
  minutesLater,
  NEXT_SHIP_ON,
  type StandingOrderWorld,
} from "../../utils/standing-order-world"
import { stripeRunTools } from "../../utils/stripe-run-tools"

jest.setTimeout(240 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const stripe = new FakeStripe()
    let s: StandingOrderWorld
    const container = () => getContainer()
    const tools = stripeRunTools(container, stripe, () => s)
    const { run, create, nextRuns, names, onlyIntent, webhookCompletes, die } = tools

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

    describe("money taken and no order", () => {
      /** Charged, and the business is suspended so that no order can be placed. */
      const stuck = async () => {
        const made = await create()
        s.dieWriting("completion_attempts")
        await expect(run(made.runId)).rejects.toThrow(/died/)
        await s.setCompany("suspended")
        await run(made.runId)
        await run(made.runId, minutesLater(11))
        expect(stripe.refunds).toEqual([])
        return made
      }

      it("is refunded once", async () => {
        const { orderId, runId } = await stuck()
        expect(await run(runId, minutesLater(22))).toBe("needs_attention")
        expect(await run(runId, minutesLater(40))).toBe("nothing")
        expect(stripe.refunds).toEqual([onlyIntent().id])
        expect(stripe.confirms()).toHaveLength(1)
        expect(names(orderId)).toEqual(["needs_attention"])
        expect(await nextRuns(orderId)).toEqual([NEXT_SHIP_ON])
      })

      it("is not refunded when the webhook places the order between the decision and the refund", async () => {
        const { runId } = await stuck()
        await s.setCompany("approved")
        const cartId = (await s.run(runId)).cart_id
        const locking = container().resolve(Modules.LOCKING) as any
        const real = locking.execute
        let locks = 0
        locking.execute = async (key: string, ...rest: unknown[]) => {
          locks += key === cartId ? 1 : 0
          if (key === cartId && locks === 2) {
            await webhookCompletes(runId)
          }
          return real.call(locking, key, ...rest)
        }
        try {
          expect(await run(runId, minutesLater(22))).toBe("adopt_order")
        } finally {
          locking.execute = real
        }
        expect(stripe.refunds).toEqual([])
        expect(await s.placed(runId)).toHaveLength(1)
      })

      it("is refunded once when it dies before that is stored", async () => {
        const { runId } = await stuck()
        s.dieWriting("refunded_at")
        await expect(run(runId, minutesLater(22))).rejects.toThrow(/died/)
        expect(await run(runId, minutesLater(37))).toBe("needs_attention")
        expect(stripe.refunds).toHaveLength(1)
        expect((await s.run(runId)).refunded_at).toEqual(minutesLater(37))
      })

      it("is refunded once when the answer is lost", async () => {
        const { runId } = await stuck()
        die("after", /refunds$/)
        await expect(run(runId, minutesLater(22))).rejects.toThrow(/no answer/)
        expect(await run(runId, minutesLater(37))).toBe("needs_attention")
        expect(stripe.refunds).toHaveLength(1)
      })

      it("is refunded when the first try does not reach Stripe", async () => {
        const { runId } = await stuck()
        die("before", /refunds$/)
        await expect(run(runId, minutesLater(22))).rejects.toThrow(/no answer/)
        expect(stripe.refunds).toEqual([])
        expect(await run(runId, minutesLater(37))).toBe("needs_attention")
        expect(stripe.refunds).toHaveLength(1)
      })

      it("is refunded once when several workers process it at once", async () => {
        const { orderId, runId } = await stuck()
        await Promise.all([1, 2, 3].map(() => run(runId, minutesLater(22))))
        expect(stripe.refunds).toHaveLength(1)
        expect(names(orderId)).toEqual(["needs_attention"])
      })

      it("needs attention when Stripe refuses the refund, and no order can follow", async () => {
        const { orderId, runId } = await stuck()
        stripe.before = (request) =>
          /refunds$/.test(request)
            ? { ok: false, status: 400, text: async () => JSON.stringify({ error: { code: "other" } }) }
            : null
        expect(await run(runId, minutesLater(22))).toBe("needs_attention")
        expect(await s.run(runId)).toMatchObject({ refunded_at: null, last_error: RUN_REASONS.refundRefused })
        expect(names(orderId)).toEqual(["needs_attention"])
        await s.setCompany("approved")
        await expect(webhookCompletes(runId)).rejects.toMatchObject({ message: expect.stringMatching(/refunded/) })
      })

      it("needs attention, and never gets an order, when it was refunded elsewhere", async () => {
        const { runId } = await stuck()
        stripe.refund(onlyIntent().id)
        await s.setCompany("approved")
        expect(await run(runId, minutesLater(13))).toBe("needs_attention")
        expect((await s.run(runId)).refunded_at).toEqual(minutesLater(13))
        expect(stripe.refunds).toHaveLength(1)
        expect(await s.placed(runId)).toHaveLength(0)
        await expect(webhookCompletes(runId)).rejects.toMatchObject({ message: expect.stringMatching(/refunded/) })
      })

      it("is not charged again when Medusa refunds a failed completion by itself", async () => {
        const { orderId, runId } = await create()
        // Fails after the payment was authorized, so Medusa gives the money back
        // and opens a new payment session, which must never be confirmed.
        const order = container().resolve("order") as any
        const real = order.addOrderTransactions
        order.addOrderTransactions = async () => {
          throw new Error("no transactions today")
        }
        try {
          expect(await run(runId)).toBe("needs_attention")
        } finally {
          order.addOrderTransactions = real
        }
        expect(stripe.charges).toHaveLength(1)
        expect(stripe.refunds).toHaveLength(1)
        expect(stripe.confirms()).toHaveLength(1)
        expect(await s.placed(runId)).toHaveLength(0)
        expect((await s.run(runId)).payment_intent_id).toBe(stripe.charges[0])
        expect(names(orderId)).toEqual(["needs_attention"])
      })
    })
  },
})
