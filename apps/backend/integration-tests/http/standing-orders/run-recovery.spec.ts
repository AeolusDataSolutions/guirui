import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import standingOrdersJob, { config as jobConfig } from "../../../src/jobs/standing-orders"
import { addDays, todayIn } from "../../../src/utils/standing-order/dates"
import { RUN_REASONS } from "../../../src/utils/standing-order/run-plan"
import { processDueRuns } from "../../../src/workflows/standing-order/process-due-runs"
import { processRun } from "../../../src/workflows/standing-order/process-run"
import { adminHeaders } from "../../utils/admin"
import {
  buildStandingOrderWorld,
  expectAround,
  daysLater,
  minutesLater,
  NEXT_SHIP_ON,
  NOW,
  SHIP_ON,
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

    describe("money taken and no order", () => {
      /** Completing fails every time: the business is suspended after the charge. */
      const stuck = async () => {
        const made = await s.createOrder()
        s.dieWriting("completion_attempts")
        await expect(run(made.runId)).rejects.toThrow(/died/)
        await s.setCompany("suspended")
        return made
      }

      it("is refunded exactly once, after two tries ten minutes apart, and needs attention", async () => {
        const { orderId, runId } = await stuck()
        expect(await run(runId)).toBe("nothing")
        expect(await s.run(runId)).toMatchObject({ status: "processing", completion_attempts: 1 })
        expect(await run(runId, minutesLater(3))).toBe("nothing")
        expect((await s.run(runId)).completion_attempts).toBe(1)
        expect(await run(runId, minutesLater(11))).toBe("nothing")
        expect((await s.run(runId)).completion_attempts).toBe(2)
        expect(await run(runId, minutesLater(15))).toBe("nothing")
        expect((await s.run(runId)).refunded_at).toBeNull()

        expect(await run(runId, minutesLater(22))).toBe("needs_attention")
        const after = await s.run(runId)
        expect(after).toMatchObject({ status: "needs_attention", order_id: null, last_error: RUN_REASONS.refunded })
        expectAround(after.refunded_at, minutesLater(22))
        expect(await run(runId, minutesLater(60))).toBe("nothing")
        expectAround((await s.run(runId)).refunded_at, minutesLater(22))
        expect(s.events(orderId).map(({ name }) => name)).toEqual(["standing_order.needs_attention"])
        expect(await s.placed(runId)).toHaveLength(0)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("is refunded with the switch off", async () => {
        const { runId } = await stuck()
        process.env.STANDING_ORDERS_ENABLED = "false"
        await run(runId)
        await run(runId, minutesLater(11))
        expect(await run(runId, minutesLater(22))).toBe("needs_attention")
      })

      it("gets its order with the switch off, once it can be placed", async () => {
        const { orderId, runId } = await stuck()
        process.env.STANDING_ORDERS_ENABLED = "false"
        await run(runId)
        await s.setCompany("approved")
        expect(await run(runId, minutesLater(11))).toBe("adopt_order")
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("never gets an order once the refund has started", async () => {
        const { runId } = await stuck()
        await run(runId)
        await run(runId, minutesLater(11))
        s.dieWriting("refunded_at")
        await expect(run(runId, minutesLater(22))).rejects.toThrow(/died/)
        await s.setCompany("approved")
        const cartId = (await s.run(runId)).cart_id
        await expect(
          completeCartWorkflow(container()).run({ input: { id: cartId as string } }),
        ).rejects.toMatchObject({ message: expect.stringContaining("refunded") })
        expect(await run(runId, minutesLater(37))).toBe("needs_attention")
        expect(await s.placed(runId)).toHaveLength(0)
      })

      it("is not refunded when the order appears at the last moment", async () => {
        const { runId } = await stuck()
        await run(runId)
        await run(runId, minutesLater(11))
        await s.setCompany("approved")
        const cartId = (await s.run(runId)).cart_id
        await completeCartWorkflow(container()).run({ input: { id: cartId } })
        expect(await run(runId, minutesLater(22))).toBe("adopt_order")
        expect((await s.run(runId)).refunded_at).toBeNull()
      })
    })

    describe("crashes", () => {
      it.each([
        ["after the cart was created", "cart_id", 2],
        ["after the payment was created", "payment_session_id", 1],
        ["before the order was placed", "completion_attempts", 1],
      ])("%s: the next pass places one order", async (_name, field, carts) => {
        const { orderId, runId } = await s.createOrder()
        s.dieWriting(field)
        await expect(run(runId)).rejects.toThrow(/died/)
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        expect(await s.placed(runId)).toHaveLength(1)
        const all = await s.carts(runId)
        expect(all).toHaveLength(carts)
        // A stray cart never has a payment.
        expect(all.filter((cart) => cart.payment_collection?.payment_sessions?.length)).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("after the order was placed: the next pass adopts it", async () => {
        const { orderId, runId } = await s.createOrder()
        s.dieFinishing()
        await expect(run(runId)).rejects.toThrow(/died/)
        expect(await nextRuns(orderId)).toEqual([])
        expect(await run(runId, minutesLater(15))).toBe("adopt_order")
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("while the next run is planned: nothing of the end is kept", async () => {
        const { orderId, runId } = await s.createOrder()
        const real = s.service.createStandingOrderRuns
        s.service.createStandingOrderRuns = async () => {
          throw new Error("died planning")
        }
        try {
          await expect(run(runId)).rejects.toThrow(/died planning/)
        } finally {
          s.service.createStandingOrderRuns = real
        }
        expect(await s.run(runId)).toMatchObject({ status: "processing", order_id: null })
        expect(await run(runId)).toBe("adopt_order")
        expect(await s.placed(runId)).toHaveLength(1)
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("while a run ends: it ends whole the next time", async () => {
        const { orderId, runId } = await s.createOrder({ skip_next: true })
        s.dieFinishing()
        await expect(run(runId)).rejects.toThrow(/died/)
        expect((await s.run(runId)).status).toBe("reminded")
        expect(await s.order(orderId)).toMatchObject({ skip_next: true, next_ship_on: SHIP_ON })
        expect(await run(runId)).toBe("skip")
        expect((await s.run(runId)).status).toBe("skipped")
        expect(await s.order(orderId)).toMatchObject({ skip_next: false, next_ship_on: NEXT_SHIP_ON })
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
      })

      it("while a late run ends: it is ended at once, with one notice", async () => {
        const { orderId, runId } = await s.createOrder()
        s.dieFinishing()
        expect(await run(runId, daysLater(7))).toBe("hold")
        expect((await s.run(runId)).last_error).toBe("The run kept failing: died finishing")
        expect(s.events(orderId).map(({ name }) => name)).toEqual(["standing_order.held"])
        expect(await run(runId, daysLater(7))).toBe("nothing")
        expect(s.events(orderId)).toHaveLength(1)
      })
    })

    describe("ending a run", () => {
      it("does not plan a second next run when a held one is tried again", async () => {
        const { orderId, runId } = await s.createOrder({}, { reminded_at: null })
        await run(runId)
        await s.service.updateStandingOrderRuns({
          id: runId,
          status: "reminded",
          reminded_at: new Date(),
          retry_on: "2027-01-20",
          cart_id: null,
        })
        expect(await run(runId, daysLater(9))).toBe("adopt_order")
        expect(await nextRuns(orderId)).toEqual([[NEXT_SHIP_ON, "scheduled"]])
        expect((await s.order(orderId)).next_ship_on).toBe(NEXT_SHIP_ON)
      })

      it("follows the ship day and cadence chosen meanwhile", async () => {
        const { orderId, runId } = await s.createOrder({ ship_day: 3, cadence_weeks: 2 })
        await run(runId)
        expect((await s.order(orderId)).next_ship_on).toBe("2027-01-27")
      })

      it("plans nothing for an order paused while its order was being placed", async () => {
        const { orderId, runId } = await s.createOrder()
        s.dieWriting("completion_attempts")
        await expect(run(runId)).rejects.toThrow(/died/)
        await s.service.updateStandingOrders({ id: orderId, status: "paused" })
        expect(await run(runId)).toBe("adopt_order")
        expect(await nextRuns(orderId)).toEqual([])
        expect((await s.order(orderId)).status).toBe("paused")
      })
    })

    it("the job runs every 15 minutes and processes what is due today", async () => {
      expect(jobConfig).toEqual({ name: "standing-orders", schedule: "*/15 * * * *" })
      const { runId } = await s.createOrder({}, { ship_on: addDays(todayIn(new Date()), 1) })
      await standingOrdersJob(container())
      expect(await s.placed(runId)).toHaveLength(1)
    })

    describe("processDueRuns", () => {
      it("processes the second run when the first throws", async () => {
        const first = await s.createOrder()
        const second = await s.createOrder()
        const seen: string[] = []
        await processDueRuns(container(), () => NOW, (async (c, id, now) => {
          seen.push(id)
          if (seen.length === 1) {
            throw new Error("boom")
          }
          return processRun(c, id, now)
        }) as typeof processRun)
        expect(seen.sort()).toEqual([first.runId, second.runId].sort())
        const placed = [...(await s.placed(first.runId)), ...(await s.placed(second.runId))]
        expect(placed).toHaveLength(1)
      })

      it("takes runs that are due or to be retried, and no others", async () => {
        const due = await s.createOrder()
        const retry = await s.createOrder({}, { ship_on: "2027-01-05", status: "processing", retry_on: "2027-01-11" })
        await s.createOrder({}, { ship_on: "2027-01-13" })
        await s.createOrder({}, { status: "held" })
        const seen: string[] = []
        await processDueRuns(container(), () => NOW, (async (_c, id) => {
          seen.push(id)
          return "nothing"
        }) as typeof processRun)
        expect(seen.sort()).toEqual([due.runId, retry.runId].sort())
      })

      it("takes more runs than Medusa lists by default", async () => {
        for (let count = 0; count < 17; count += 1) {
          await s.createOrder()
        }
        const seen: string[] = []
        await processDueRuns(container(), () => NOW, (async (_c, id) => {
          seen.push(id)
          return "nothing"
        }) as typeof processRun)
        expect(seen).toHaveLength(17)
      })

      it("only settles runs already started while the switch is off", async () => {
        const started = await s.createOrder()
        s.dieWriting("completion_attempts")
        await expect(run(started.runId)).rejects.toThrow(/died/)
        const fresh = await s.createOrder()
        process.env.STANDING_ORDERS_ENABLED = "false"
        await processDueRuns(container(), () => NOW)
        expect(await s.placed(started.runId)).toHaveLength(1)
        expect(await s.placed(fresh.runId)).toHaveLength(0)
        expect((await s.run(fresh.runId)).status).toBe("reminded")
      })
    })
  },
})
