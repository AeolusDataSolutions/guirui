import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { CONSENT_VERSION } from "../../../src/utils/standing-order/choice"
import { estimateRun } from "../../../src/utils/standing-order/estimate"
import { RUN_REASONS } from "../../../src/utils/standing-order/run-plan"
import { createStandingOrderFromOrder } from "../../../src/workflows/standing-order/create-from-order"
import { processRun } from "../../../src/workflows/standing-order/process-run"
import { adminHeaders } from "../../utils/admin"
import {
  buildStandingOrderWorld,
  daysLater,
  NEXT_SHIP_ON,
  NOW,
  QUANTITY,
  SHIP_ON,
  TOTAL,
  type StandingOrderWorld,
} from "../../utils/standing-order-world"

jest.setTimeout(240 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let s: StandingOrderWorld
    const container = () => getContainer()
    const run = (runId: string, now: Date = NOW) => processRun(container(), runId, now)

    beforeAll(async () => {
      s = await buildStandingOrderWorld({ api, adminHeaders, container: container() })
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      s.restore()
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    const nextRuns = async (orderId: string) =>
      (await s.order(orderId)).runs
        .map(({ ship_on, status }) => [ship_on, status])
        .filter(([shipOn]) => shipOn !== SHIP_ON)

    describe("a due run", () => {
      it("places one order at the planned price, with free shipping, like one from checkout", async () => {
        const { orderId, runId } = await s.createOrder({}, {}, [
          { variant_id: s.w.wholesale.variantId, quantity: QUANTITY, held_amount: 60, held_until: "2999-01-01" },
        ])
        expect(await run(runId)).toBe("adopt_order")

        const orders = await s.placed(runId)
        expect(orders).toHaveLength(1)
        expect(orders[0]).toMatchObject({
          customer_id: s.buyer.customerId,
          email: s.buyer.email,
          sales_channel_id: s.w.wholesale.channelId,
          status: "pending",
          shipping_address: { address_1: "1 Main St" },
          billing_address: { address_1: "1 Main St" },
          metadata: { company_id: s.buyer.companyId, standing_order_run_id: runId },
        })
        expect(Number(orders[0].total)).toBe(300)
        expect(orders[0].items.map((item) => [Number(item.unit_price), Number(item.quantity)])).toEqual([[60, QUANTITY]])
        expect(orders[0].shipping_methods.map(({ amount }) => Number(amount))).toEqual([0])
        expect(orders[0].metadata).not.toHaveProperty("standing_order")

        const after = await s.run(runId)
        expect(after).toMatchObject({
          status: "succeeded",
          order_id: orders[0].id,
          cart_id: orders[0].cart.id,
          completion_attempts: 1,
          last_error: null,
        })
        expect(after.payment_session_id).toEqual(expect.any(String))

        const [cart] = await s.carts(runId)
        expect(cart.company.id).toBe(s.buyer.companyId)
        expect(cart.approvals ?? []).toHaveLength(0)
      })

      it("plans the next run one cadence later", async () => {
        const { orderId, runId } = await s.createOrder()
        await run(runId)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
        expect(await s.order(orderId)).toMatchObject({ status: "active", next_ship_on: NEXT_SHIP_ON })
      })

      it("charges what the estimate said", async () => {
        const { orderId, runId } = await s.createOrder()
        const estimate = await estimateRun(container(), orderId)
        expect(estimate).toMatchObject({ problem: null, total: TOTAL })
        await run(runId)
        expect(Number((await s.placed(runId))[0].total)).toBe(estimate.total)
      })

      it("ships what the reminder told, not items saved since", async () => {
        const told = [{ variant_id: s.w.wholesale.variantId, quantity: QUANTITY, unit: 73.17 }]
        const { orderId, runId } = await s.createOrder({}, { told_lines: told }, [
          { variant_id: s.w.wholesale.variantId, quantity: 2 },
        ])
        expect(await run(runId)).toBe("adopt_order")
        const [placed] = await s.placed(runId)
        expect(placed.items.map((item) => [item.variant_id, Number(item.quantity)])).toEqual([
          [s.w.wholesale.variantId, QUANTITY],
        ])
        expect(Number(placed.total)).toBe(TOTAL)
        // The saved items are for the following run.
        expect((await s.order(orderId)).items.map(({ quantity }) => Number(quantity))).toEqual([2])
      })

      it("places one order when processed twice", async () => {
        const { orderId, runId } = await s.createOrder()
        await run(runId)
        expect(await run(runId)).toBe("nothing")
        expect(await run(runId, daysLater(3))).toBe("nothing")
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toHaveLength(1)
      })

      it("places one order when processed by several workers at once", async () => {
        const { orderId, runId } = await s.createOrder()
        const results = await Promise.all(Array.from({ length: 4 }, () => run(runId)))
        expect(results.sort()).toEqual(["adopt_order", "nothing", "nothing", "nothing"])
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await s.carts(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toHaveLength(1)
      })

      it("keeps out a worker in another process, which shares only the database", async () => {
        const { runId } = await s.createOrder()
        const pg = container().resolve(ContainerRegistrationKeys.PG_CONNECTION)
        const key = `standing-order-run-${runId}`
        let done = false
        let job: Promise<unknown> = Promise.resolve()
        await pg.transaction(async (trx) => {
          await trx.raw("select pg_advisory_xact_lock(hashtextextended(?, 0))", [key])
          job = run(runId).then(() => {
            done = true
          })
          await new Promise((resolve) => setTimeout(resolve, 1000))
          expect(done).toBe(false)
          expect((await s.run(runId)).cart_id).toBeNull()
        })
        await job
        expect(await s.placed(runId)).toHaveLength(1)
      })

      it("writes each step where another connection sees it at once", async () => {
        const { runId } = await s.createOrder()
        const pg = container().resolve(ContainerRegistrationKeys.PG_CONNECTION)
        const seen: unknown[] = []
        const real = s.service.updateStandingOrderRuns
        s.service.updateStandingOrderRuns = async (...args: unknown[]) => {
          const result = await real.apply(s.service, args)
          const { rows } = await pg.raw("select cart_id, payment_session_id from standing_order_run where id = ?", [runId])
          seen.push([Boolean(rows[0].cart_id), Boolean(rows[0].payment_session_id)])
          return result
        }
        try {
          await run(runId)
        } finally {
          s.service.updateStandingOrderRuns = real
        }
        expect(seen.slice(0, 2)).toEqual([[true, false], [true, true]])
      })

      it("does not start another standing order", async () => {
        const { runId } = await s.createOrder()
        s.dieWriting("completion_attempts")
        await expect(run(runId)).rejects.toThrow(/died/)
        // Even a cart that somehow carries a buyer's choice.
        const cartId = (await s.run(runId)).cart_id
        await (container().resolve(Modules.CART) as any).updateCarts(cartId, {
          metadata: {
            company_id: s.buyer.companyId,
            standing_order_run_id: runId,
            standing_order: { weeks: 4, day: 1, consent_version: CONSENT_VERSION },
          },
        })
        await run(runId)
        const [placed] = await s.placed(runId)
        expect(await createStandingOrderFromOrder(container(), placed.id)).toBeNull()
        expect(await s.service.listStandingOrders({ source_order_id: placed.id })).toHaveLength(0)
      })
    })

    describe("an order that was placed some other way", () => {
      /** A run whose cart exists and is paid, stopped before the order. */
      const paid = async () => {
        const made = await s.createOrder()
        s.dieWriting("completion_attempts")
        await expect(run(made.runId)).rejects.toThrow(/died/)
        return { ...made, cartId: (await s.run(made.runId)).cart_id as string }
      }

      it("is adopted", async () => {
        const { orderId, runId, cartId } = await paid()
        const { result } = await completeCartWorkflow(container()).run({ input: { id: cartId } })
        expect(await run(runId)).toBe("adopt_order")
        expect(await s.run(runId)).toMatchObject({ status: "succeeded", order_id: result.id, completion_attempts: 0 })
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("is adopted with the switch off, and after the order was canceled", async () => {
        const { orderId, runId, cartId } = await paid()
        await completeCartWorkflow(container()).run({ input: { id: cartId } })
        process.env.STANDING_ORDERS_ENABLED = "false"
        await s.service.updateStandingOrders({ id: orderId, status: "canceled" })
        expect(await run(runId)).toBe("adopt_order")
        expect((await s.run(runId)).status).toBe("succeeded")
        expect(await nextRuns(orderId)).toEqual([])
        expect(await s.order(orderId)).toMatchObject({ status: "canceled", next_ship_on: null })
      })

      it("is not adopted when placing it fails after all", async () => {
        const { runId, cartId } = await paid()
        const other = await s.createOrder()
        await run(other.runId)
        const [taken] = await s.placed(other.runId)
        // The webhook linked an order to the cart, and takes it back.
        const locking = container().resolve(Modules.LOCKING)
        const link = container().resolve(ContainerRegistrationKeys.LINK)
        const pair = { [Modules.ORDER]: { order_id: taken.id }, [Modules.CART]: { cart_id: cartId } }
        // An order may be linked to one cart only.
        await link.dismiss({ [Modules.ORDER]: { order_id: taken.id }, [Modules.CART]: { cart_id: taken.cart.id } })
        await locking.acquire(cartId, { expire: 120 })
        await link.create(pair)
        const job = run(runId)
        await new Promise((resolve) => setTimeout(resolve, 1000))
        await link.dismiss(pair)
        await locking.release(cartId)
        expect(await job).toBe("adopt_order")
        expect((await s.run(runId)).order_id).not.toBe(taken.id)
        expect(await s.placed(runId)).toHaveLength(1)
      })

      it("is not adopted while it is being placed", async () => {
        const { runId, cartId } = await paid()
        // Stripe's webhook is completing the cart: Medusa holds the cart's lock.
        const locking = container().resolve(Modules.LOCKING)
        await locking.acquire(cartId, { expire: 120 })
        let done = false
        const job = run(runId).then((step) => {
          done = true
          return step
        })
        await new Promise((resolve) => setTimeout(resolve, 1000))
        expect(done).toBe(false)
        await locking.release(cartId)
        expect(await job).toBe("adopt_order")
        expect(await s.placed(runId)).toHaveLength(1)
      })
    })

    describe("a run that must not go ahead", () => {
      it("is held when late, with the next run planned", async () => {
        const { orderId, runId } = await s.createOrder()
        expect(await run(runId, daysLater(7))).toBe("hold")
        expect(await s.run(runId)).toMatchObject({ status: "held", last_error: RUN_REASONS.late, cart_id: null })
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
        expect(await s.order(orderId)).toMatchObject({ status: "active", next_ship_on: NEXT_SHIP_ON })
        expect(s.events(orderId)).toEqual([
          { name: "standing_order.held", data: { id: orderId, run_id: runId, reason: RUN_REASONS.late, at: expect.any(String) } },
        ])
        expect(await run(runId, daysLater(7))).toBe("nothing")
        expect(s.events(orderId)).toHaveLength(1)
      })

      it("is held when very late, and the next run leaves time for a reminder", async () => {
        const { orderId, runId } = await s.createOrder()
        // 8 February: the run of 9 February would be charged today.
        await run(runId, daysLater(28))
        expect(await nextRuns(orderId)).toEqual([["2027-03-09", "scheduled"]])
      })

      it("pauses the order when the company was suspended after the reminder", async () => {
        const { orderId, runId } = await s.createOrder()
        await s.setCompany("suspended")
        expect(await run(runId)).toBe("pause")
        expect(await s.run(runId)).toMatchObject({ status: "held", last_error: RUN_REASONS.company, cart_id: null })
        expect(await s.order(orderId)).toMatchObject({ status: "paused", paused_reason: RUN_REASONS.company })
        expect(await nextRuns(orderId)).toEqual([])
        expect(await s.placed(runId)).toHaveLength(0)
        expect(s.events(orderId).map(({ name }) => name)).toEqual(["standing_order.paused"])
      })

      it("sends no second Paused when the order was paused while the run was ending", async () => {
        const { orderId, runId } = await s.createOrder()
        await s.setCompany("suspended")
        // The suspension's own handler pauses the order (and tells the buyer)
        // between the run's read and its end.
        const real = s.service.finishRun
        s.service.finishRun = async (...args: unknown[]) => {
          s.restore()
          await s.service.pauseStandingOrder({ id: orderId, reason: "company_suspended" })
          return real.apply(s.service, args)
        }
        try {
          expect(await run(runId)).toBe("pause")
        } finally {
          s.restore()
          await s.setCompany("approved")
        }
        expect(await s.run(runId)).toMatchObject({ status: "held", last_error: RUN_REASONS.company })
        expect(await s.order(orderId)).toMatchObject({ status: "paused", paused_reason: "company_suspended" })
        expect(s.events(orderId)).toEqual([])
      })

      it("is skipped when asked to, once", async () => {
        const { orderId, runId } = await s.createOrder({ skip_next: true })
        expect(await run(runId)).toBe("skip")
        expect((await s.run(runId)).status).toBe("skipped")
        expect(await s.order(orderId)).toMatchObject({ skip_next: false, next_ship_on: NEXT_SHIP_ON })
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
        expect(s.events(orderId)).toEqual([])
      })

      it.each<[string, Record<string, unknown>, string]>([
        ["without a reminder", { reminded_at: null }, RUN_REASONS.notReminded],
        ["without a told amount", { told_amount: null }, RUN_REASONS.notReminded],
        ["when the total is a cent above the told amount", { told_amount: TOTAL - 0.01 }, RUN_REASONS.overTold],
      ])("is held %s, with no payment", async (_name, changes, reason) => {
        const { runId } = await s.createOrder({}, changes)
        expect(await run(runId)).toBe("hold")
        expect(await s.run(runId)).toMatchObject({ status: "held", last_error: reason, payment_session_id: null })
        expect(await s.placed(runId)).toHaveLength(0)
      })

      it("is held with the reason its estimate gave", async () => {
        const { orderId, runId } = await s.createOrder({}, {}, [
          { variant_id: s.w.retail.variantId, quantity: 1 },
        ])
        const { problem } = await estimateRun(container(), orderId)
        expect(problem).toEqual(expect.any(String))
        expect(await run(runId)).toBe("hold")
        expect((await s.run(runId)).last_error).toBe(problem)
      })

      it("is held when shipping is not free, leaving no cart", async () => {
        const option = (
          await api.get(`/admin/shipping-options/${s.w.wholesale.shippingOptionId}?fields=*prices`, adminHeaders)
        ).data.shipping_option
        await api.post(
          `/admin/shipping-options/${option.id}`,
          { prices: option.prices.map(({ id }) => ({ id, amount: 7, currency_code: "usd" })) },
          adminHeaders,
        )
        const { runId } = await s.createOrder({}, { told_amount: 1000 })
        expect(await run(runId)).toBe("hold")
        expect((await s.run(runId)).last_error).toMatch(/shipping/i)
        expect(await s.carts(runId)).toHaveLength(0)
      })

      it("is held above the buyer's spending limit, before any charge", async () => {
        const { data } = await s.query.graph({
          entity: "customer",
          fields: ["employee.id"],
          filters: { id: s.buyer.customerId },
        })
        await (container().resolve("company") as any).updateEmployees({
          id: (data[0] as any).employee.id,
          spending_limit: 100,
        })
        const { runId } = await s.createOrder()
        expect(await run(runId)).toBe("hold")
        expect((await s.run(runId)).last_error).toMatch(/spending limit/)
        expect((await s.run(runId)).payment_session_id).toBeNull()
      })

      it.each(["paused", "canceled"])("waits while the order is %s", async (status) => {
        const { runId } = await s.createOrder({ status })
        expect(await run(runId)).toBe("nothing")
        expect((await s.run(runId)).status).toBe("reminded")
      })

      it("waits while the switch is off, and for its charge date", async () => {
        const { runId } = await s.createOrder()
        expect(await run(runId, daysLater(-1))).toBe("nothing")
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect(await run(runId)).toBe("nothing")
        expect(await s.carts(runId)).toHaveLength(0)
      })

      it("refuses the manual provider outside tests", async () => {
        const { runId } = await s.createOrder()
        const step = await processRun(container(), runId, NOW, {
          stripe: { fetch, apiKey: undefined },
          env: { ...process.env, NODE_ENV: "production" },
        })
        expect(step).toBe("hold")
        expect(await s.carts(runId)).toHaveLength(0)
      })

      it("is held when late even if its items cannot be checked", async () => {
        const { runId } = await s.createOrder()
        const query = s.query as any
        const graph = query.graph
        query.graph = (input: { entity: string }, ...rest: unknown[]) => {
          if (input.entity === "product_variant") {
            throw new Error("variants are unreadable")
          }
          return graph.call(query, input, ...rest)
        }
        try {
          await expect(run(runId)).rejects.toThrow(/unreadable/)
          expect(await run(runId, daysLater(4))).toBe("hold")
          expect((await s.run(runId)).last_error).toBe(RUN_REASONS.late)
        } finally {
          query.graph = graph
        }
      })

      it("records an error, and is as it was for the next time", async () => {
        const { orderId, runId } = await s.createOrder({
          shipping_address: { address_1: "1 Rue", country_code: "ca", postal_code: "H2X 1Y4" },
        })
        await expect(run(runId)).rejects.toThrow()
        expect(await s.run(runId)).toMatchObject({ status: "reminded", cart_id: null, last_error: expect.any(String) })
        expect(await s.carts(runId)).toHaveLength(0)
        expect(await nextRuns(orderId)).toEqual([])
      })
    })
  },
})
