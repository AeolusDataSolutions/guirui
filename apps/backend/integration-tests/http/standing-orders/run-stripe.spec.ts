import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CHARGE_PROBLEMS } from "../../../src/workflows/standing-order/run-facts"
import { processRun } from "../../../src/workflows/standing-order/process-run"
import { RUN_REASONS } from "../../../src/utils/standing-order/run-plan"
import { adminHeaders } from "../../utils/admin"
import { FakeStripe, installFakeStripe, STRIPE_CUSTOMER, STRIPE_PROVIDER } from "../../utils/fake-stripe"
import {
  buildStandingOrderWorld,
  daysLater,
  minutesLater,
  NOW,
  TOTAL,
  NEXT_SHIP_ON,
  type StandingOrderWorld,
} from "../../utils/standing-order-world"
import { stripeRunTools } from "../../utils/stripe-run-tools"

jest.setTimeout(240 * 1000)

const CENTS = Math.round(TOTAL * 100)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const stripe = new FakeStripe()
    let s: StandingOrderWorld
    const container = () => getContainer()
    const tools = stripeRunTools(container, stripe, () => s)
    const { run, create, nextRuns, names, useCard, onlyIntent, webhookCompletes, die, expectOneOrder, expectNothingCharged } = tools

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

    describe("a due run", () => {
      it("creates one unconfirmed payment for the card's customer, confirms it once and places one order", async () => {
        const { orderId, runId } = await create()
        let status: string | undefined
        stripe.before = (request) => {
          if (request.startsWith("POST confirm")) {
            status = onlyIntent().status
          }
          return null
        }
        expect(await run(runId)).toBe("adopt_order")
        expect(status).toBe("requires_confirmation")
        await expectOneOrder(runId, orderId)
        expect(stripe.confirmKeys).toEqual([`standing-order-run-${runId}-1`])
        const intent = onlyIntent()
        expect(intent).toMatchObject({
          amount: CENTS,
          currency: "usd",
          customer: STRIPE_CUSTOMER,
          metadata: { standing_order_run_id: runId, session_id: (await s.run(runId)).payment_session_id },
        })
        expect((await s.run(runId)).payment_intent_id).toBe(intent.id)
      })

      it("confirms once when several workers process it at once", async () => {
        const { orderId, runId } = await create()
        await Promise.all([run(runId), run(runId), run(runId)])
        await expectOneOrder(runId, orderId)
        expect(stripe.confirms()).toHaveLength(1)
      })

      it("adopts the order of a webhook that completes the cart right after the charge", async () => {
        const { orderId, runId } = await create()
        stripe.after = async (request) => {
          if (request.startsWith("POST confirm")) {
            await webhookCompletes(runId)
          }
        }
        expect(await run(runId)).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        expect((await s.run(runId)).completion_attempts).toBe(0)
      })

      it("waits while the payment is processing, then places the order", async () => {
        const { orderId, runId } = await create({ payment_method_id: "pm_slow" })
        expect(await run(runId)).toBe("nothing")
        await s.setCompany("suspended")
        expect(await run(runId, daysLater(10))).toBe("nothing")
        expect((await s.run(runId)).status).toBe("processing")
        await s.setCompany("approved")
        stripe.settle(onlyIntent().id)
        expect(await run(runId)).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
      })

      it.each([
        ["belongs to another customer", "pm_other"],
        ["was removed", "pm_gone"],
        ["does not exist", "pm_missing"],
        ["is not a card", "pm_bank"],
      ])("is held without a payment when the card %s", async (_name, card) => {
        const { orderId, runId } = await create({ payment_method_id: card })
        expect(await run(runId)).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(CHARGE_PROBLEMS.card)
        expect(stripe.intents.size).toBe(0)
        expect(names(orderId)).toEqual(["held"])
        expect(await nextRuns(orderId)).toEqual([NEXT_SHIP_ON])
      })

      it("is held with no payment when the total is above the told amount", async () => {
        const { runId } = await create({}, { told_amount: TOTAL - 0.01 })
        expect(await run(runId)).toBe("hold")
        expect(stripe.intents.size).toBe(0)
      })
    })

    describe("crashes: one order and one charge", () => {
      it.each([
        ["after the cart was created", "cart_id", 1],
        ["after the payment was created", "payment_intent_id", 1],
        ["after the card was charged", "confirmed_attempt", 1],
        ["before the order was placed", "completion_attempts", 1],
      ])("%s", async (_name, field, confirms) => {
        const { orderId, runId } = await create()
        s.dieWriting(field)
        await expect(run(runId)).rejects.toThrow(/died/)
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        onlyIntent()
        expect(stripe.confirms()).toHaveLength(confirms)
      })

      it("after the order was placed", async () => {
        const { orderId, runId } = await create()
        s.dieFinishing()
        await expect(run(runId)).rejects.toThrow(/died/)
        const asked = stripe.requests.length
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        // The order is enough: Stripe is not needed to adopt it.
        expect(stripe.requests).toHaveLength(asked)
        expect(stripe.confirms()).toHaveLength(1)
      })

      it("when the answer to the charge is lost", async () => {
        const { orderId, runId } = await create()
        die("after", /^POST confirm/)
        await expect(run(runId)).rejects.toThrow(/no answer/)
        expect(await s.run(runId)).toMatchObject({ status: "processing", confirmed_attempt: 0 })
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        expect(stripe.confirms()).toHaveLength(1)
      })

      it("when the charge does not reach Stripe", async () => {
        const { orderId, runId } = await create()
        die("before", /^POST confirm/)
        await expect(run(runId)).rejects.toThrow(/no answer/)
        await expectNothingCharged(runId)
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        expect(stripe.confirmKeys).toEqual([`standing-order-run-${runId}-1`])
      })

      it("when the process dies inside Medusa, after Stripe made the payment", async () => {
        const { orderId, runId } = await create()
        s.dieWriting("payment_intent_id")
        await expect(run(runId)).rejects.toThrow(/died/)
        // As left by a death before Medusa stored the answer on the session.
        const pg = container().resolve(ContainerRegistrationKeys.PG_CONNECTION)
        await pg.raw("update payment_session set data = '{\"payment_method\":\"pm_good\"}'::jsonb where provider_id = ?", [
          STRIPE_PROVIDER,
        ])
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        onlyIntent()
        expect(stripe.confirms()).toHaveLength(1)
      })

      it("when Medusa drops the session after Stripe made the payment", async () => {
        const { orderId, runId } = await create()
        // Medusa removes the session it was creating; its payment is left behind.
        die("after", /^create/)
        await expect(run(runId)).rejects.toBeDefined()
        expect(stripe.intents.size).toBe(1)
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
        expect([...stripe.intents.values()].map(({ status }) => status)).toEqual(["canceled", "succeeded"])
        expect(stripe.confirms()).toHaveLength(1)
      })

      it("when the card is replaced between a lost charge and its repeat", async () => {
        const { orderId, runId } = await create()
        die("after", /^POST confirm/)
        await expect(run(runId)).rejects.toThrow(/no answer/)
        stripe.cards.pm_new = { customer: STRIPE_CUSTOMER, outcome: "succeed" }
        await useCard(orderId, "pm_new")
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
      })

      it("when the card is replaced after a lost decline, the old key still decides", async () => {
        const { orderId, runId } = await create({ payment_method_id: "pm_bad" })
        die("after", /^POST confirm/)
        await expect(run(runId)).rejects.toThrow(/no answer/)
        await useCard(orderId, "pm_good")
        expect(await run(runId, minutesLater(15))).toBe("declined")
        await expectNothingCharged(runId)
        expect(new Set(stripe.confirmKeys)).toEqual(new Set([`standing-order-run-${runId}-1`]))
        expect(await run(runId, daysLater(2))).toBe("adopt_order")
        expect(stripe.charges).toHaveLength(1)
      })

      it("a run that cannot reach Stripe stays as it is", async () => {
        const { runId } = await create()
        s.dieWriting("completion_attempts")
        await expect(run(runId)).rejects.toThrow(/died/)
        die("before", /^GET read pi_/)
        await expect(run(runId, minutesLater(15))).rejects.toThrow(/no answer/)
        expect(await s.run(runId)).toMatchObject({ status: "processing", completion_attempts: 0 })
        expect((await s.run(runId)).last_error).toMatch(/Stripe request failed/)
        expect((await s.run(runId)).last_error).not.toMatch(/sk_/)
      })
    })

    describe("with the switch off", () => {
      it("places the order for money already taken, and asks for no more", async () => {
        const { orderId, runId } = await create()
        die("after", /^POST confirm/)
        await expect(run(runId)).rejects.toThrow(/no answer/)
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        await expectOneOrder(runId, orderId)
      })

      it("confirms nothing", async () => {
        const { runId } = await create()
        die("before", /^POST confirm/)
        await expect(run(runId)).rejects.toThrow()
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect(await run(runId, minutesLater(15))).toBe("nothing")
        expect(onlyIntent().status).toBe("requires_confirmation")
        await expectNothingCharged(runId)
      })

      it("creates no payment for a cart that exists", async () => {
        const { runId } = await create()
        die("before", /^GET list/)
        await expect(run(runId)).rejects.toThrow()
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect(await run(runId, minutesLater(15))).toBe("nothing")
        expect(stripe.intents.size).toBe(0)
      })
    })

    describe("errors that will not go away", () => {
      const refuseReads = (status: number) => {
        stripe.before = (request) =>
          request.startsWith("GET read pi_") ? { ok: false, status, text: async () => "{}" } : null
      }

      it("leave the run for the next job until its late limit, then ask for attention", async () => {
        const { orderId, runId } = await create()
        s.dieWriting("completion_attempts")
        await expect(run(runId)).rejects.toThrow(/died/)
        refuseReads(404)
        await expect(run(runId, daysLater(3))).rejects.toThrow(/404/)
        expect((await s.run(runId)).status).toBe("processing")
        expect(names(orderId)).toEqual([])
        expect(await run(runId, daysLater(4))).toBe("needs_attention")
        expect((await s.run(runId)).last_error).toMatch(/kept failing.*404/)
        expect(names(orderId)).toEqual(["needs_attention"])
        expect(await nextRuns(orderId)).toEqual([NEXT_SHIP_ON])
        expect(await run(runId, daysLater(5))).toBe("nothing")
      })

      it("end a run without a payment as held", async () => {
        const { orderId, runId } = await create()
        const query = container().resolve(ContainerRegistrationKeys.QUERY) as any
        const graph = query.graph
        query.graph = (input: { entity: string }, ...rest: unknown[]) => {
          if (input.entity === "customer") {
            throw new Error("customers are unreadable")
          }
          return graph.call(query, input, ...rest)
        }
        try {
          await expect(run(runId, daysLater(3))).rejects.toThrow(/unreadable/)
          expect(await run(runId, daysLater(4))).toBe("hold")
        } finally {
          query.graph = graph
        }
        expect((await s.run(runId)).last_error).toMatch(/kept failing: customers are unreadable/)
        expect(names(orderId)).toEqual(["held"])
        expect(await nextRuns(orderId)).toEqual([NEXT_SHIP_ON])
      })

      it("cannot keep a late run from being held: lateness comes before the card", async () => {
        const { orderId, runId } = await create({ payment_method_id: "card_legacy" })
        await expect(run(runId)).rejects.toThrow(/Invalid Stripe id/)
        expect(await run(runId, daysLater(4))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(RUN_REASONS.late)
        expect(names(orderId)).toEqual(["held"])
      })

      it("end the run without a key, once it is late", async () => {
        const { runId } = await create()
        const keyless = { ...stripe.deps, stripe: { ...stripe.deps.stripe, apiKey: undefined } }
        await expect(processRun(container(), runId, daysLater(4), keyless)).resolves.toBe("hold")
      })
    })

    it("does nothing without a Stripe key", async () => {
      const { runId } = await create()
      await expect(
        processRun(container(), runId, NOW, { ...stripe.deps, stripe: { ...stripe.deps.stripe, apiKey: undefined } }),
      ).rejects.toThrow(/not configured/)
      expect(await s.carts(runId)).toHaveLength(0)
    })
  },
})
