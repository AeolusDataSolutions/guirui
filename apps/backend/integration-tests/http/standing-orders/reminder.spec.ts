import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { estimateRun } from "../../../src/utils/standing-order/estimate"
import { dispatchServiceEmail } from "../../../src/email/dispatch"
import { pauseOrdersOfCompany } from "../../../src/workflows/standing-order/pause-for-company"
import { processRun } from "../../../src/workflows/standing-order/process-run"
import { remindRun } from "../../../src/workflows/standing-order/remind-runs"
import { adminHeaders } from "../../utils/admin"
import {
  buildStandingOrderWorld,
  daysLater,
  expectAround,
  NOW,
  SHIP_ON,
  TOTAL,
  type StandingOrderWorld,
} from "../../utils/standing-order-world"

jest.setTimeout(240 * 1000)

jest.mock("../../../src/email/dispatch", () => {
  const original = jest.requireActual("../../../src/email/dispatch")
  const send = jest.fn().mockResolvedValue(true)
  return {
    ...original,
    dispatchServiceEmail: send,
    dispatchServiceEmails: async (messages: unknown[], container: unknown) => {
      await Promise.all(messages.map((message) => send(message, container)))
    },
  }
})

/** Four days before shipping, at noon in Los Angeles. */
const REMIND_AT = new Date("2027-01-09T20:00:00Z")
const NOTIFY = "owner@example.com"
const UNREMINDED = { status: "scheduled", reminded_at: null, told_amount: null }

const eventually = async (check: () => void, tries = 60) => {
  for (let i = 0; ; i += 1) {
    try {
      return check()
    } catch (error) {
      if (i >= tries) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let s: StandingOrderWorld
    const container = () => getContainer()
    const spy = jest.mocked(dispatchServiceEmail)
    const remind = (runId: string, now: Date = REMIND_AT) => remindRun(container(), runId, now)
    const sent = (metric: string) =>
      spy.mock.calls.map(([payload]) => payload).filter(({ metricName }) => metricName === metric)
    const names = (orderId: string) => s.events(orderId).map(({ name }) => name)

    beforeAll(async () => {
      process.env.SMTP_ENABLED = "true"
      s = await buildStandingOrderWorld({ api, adminHeaders, container: container() })
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      process.env.WHOLESALE_URL = "https://wholesale.example.com"
      process.env.WHOLESALE_NOTIFY_EMAIL = NOTIFY
      spy.mockClear()
      s.restore()
    })
    afterAll(() => {
      delete process.env.SMTP_ENABLED
      delete process.env.STANDING_ORDERS_ENABLED
      delete process.env.WHOLESALE_URL
      delete process.env.WHOLESALE_NOTIFY_EMAIL
    })

    describe("a reminder", () => {
      it("tells the buyer the total, once, and stores what was told", async () => {
        const { orderId, runId } = await s.createOrder({ card_brand: "visa", card_last4: "4242" }, UNREMINDED)
        expect(await remind(runId)).toBe("reminded")

        const run = await s.run(runId)
        expect(run).toMatchObject({
          status: "reminded",
          told_lines: [{ variant_id: s.w.wholesale.variantId, quantity: 5, unit: 73.17 }],
        })
        expect(Number(run.told_amount)).toBe(TOTAL)
        expectAround(run.reminded_at, REMIND_AT)
        expect(await remind(runId)).toBe("nothing")
        expect(names(orderId)).toEqual(["standing_order.reminder"])
        expect(s.events(orderId)[0].data).toEqual({ id: orderId, run_id: runId, at: expect.any(String) })

        await eventually(() => expect(sent("Standing Order Reminder")).toHaveLength(1))
        const [notice] = sent("Standing Order Reminder")
        expect(notice.profile.email).toBe(s.buyer.email)
        expect(notice.uniqueId).toBe(
          `standing_order.reminder:${runId}:${SHIP_ON}:${new Date(run.reminded_at).toISOString()}`,
        )
        expect(notice.properties).toMatchObject({
          StandingOrderId: orderId,
          RunId: runId,
          ShipDate: SHIP_ON,
          ChargeDate: "2027-01-11",
          Total: TOTAL,
          Currency: "usd",
          CadenceWeeks: 4,
          CardBrand: "visa",
          CardLast4: "4242",
          AccountURL: `https://wholesale.example.com/us/account/standing-orders/${orderId}`,
        })
        expect(notice.properties.Items).toEqual([
          { ProductTitle: expect.any(String), VariantTitle: expect.any(String), Quantity: 5, UnitPrice: 73.17 },
        ])
      })

      it("tells the lines stored on the run, even after the items change", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED)
        await remind(runId)
        const { items } = await s.order(orderId)
        await s.service.updateStandingOrderItems({ id: items[0].id, quantity: 9 })

        await eventually(() => expect(sent("Standing Order Reminder")).toHaveLength(1))
        expect(sent("Standing Order Reminder")[0].properties.Items).toEqual([
          { ProductTitle: expect.any(String), VariantTitle: expect.any(String), Quantity: 5, UnitPrice: 73.17 },
        ])
      })

      it("is sent again, under a new key, for a run moved to a new date", async () => {
        const { runId } = await s.createOrder({}, UNREMINDED)
        await remind(runId)
        const moved = "2027-01-19"
        await s.service.updateStandingOrderRuns({ id: runId, ship_on: moved, ...UNREMINDED, told_lines: null })
        expect(await remind(runId, daysLater(7, REMIND_AT))).toBe("reminded")

        await eventually(() => expect(sent("Standing Order Reminder")).toHaveLength(2))
        const keys = sent("Standing Order Reminder").map(({ uniqueId }) => uniqueId)
        expect(new Set(keys).size).toBe(2)
        expect(keys.some((key) => key?.includes(`:${moved}:`))).toBe(true)
      })

      it("is undone when it cannot be announced, so the next job reminds again", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED)
        const bus = container().resolve(Modules.EVENT_BUS) as any
        const emit = bus.emit
        bus.emit = async (message: { name?: string }, ...rest: unknown[]) => {
          if (message?.name === "standing_order.reminder") {
            bus.emit = emit
            throw new Error("event bus is down")
          }
          return emit.call(bus, message, ...rest)
        }
        try {
          expect(await remind(runId)).toBe("nothing")
        } finally {
          bus.emit = emit
        }
        expect(await s.run(runId)).toMatchObject({ ...UNREMINDED, told_lines: null })
        // Not reminded, so never charged.
        expect(await processRun(container(), runId, daysLater(2, REMIND_AT))).toBe("hold")
        expect((await s.run(runId)).last_error).toMatch(/reminder/)
        expect(names(orderId)).toEqual(["standing_order.held"])
      })

      it("is sent on the next job after one that could not be announced", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED)
        const bus = container().resolve(Modules.EVENT_BUS) as any
        const emit = bus.emit
        bus.emit = async (message: { name?: string }, ...rest: unknown[]) => {
          if (message?.name === "standing_order.reminder") {
            bus.emit = emit
            throw new Error("event bus is down")
          }
          return emit.call(bus, message, ...rest)
        }
        try {
          expect(await remind(runId)).toBe("nothing")
        } finally {
          bus.emit = emit
        }
        expect(await remind(runId)).toBe("reminded")
        expect((await s.run(runId)).status).toBe("reminded")
        expect(names(orderId)).toEqual(["standing_order.reminder"])
      })

      it("is sent once when two jobs run at the same time", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED)
        const results = await Promise.all(Array.from({ length: 4 }, () => remind(runId)))
        expect(results.sort()).toEqual(["nothing", "nothing", "nothing", "reminded"])
        expect(names(orderId)).toEqual(["standing_order.reminder"])
      })

      it("is sent for the amount the buyer will be charged", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED)
        const estimate = await estimateRun(container(), orderId)
        await remind(runId)
        expect(Number((await s.run(runId)).told_amount)).toBe(estimate.total)
      })

      it.each([
        ["before the reminder day", daysLater(-3, REMIND_AT)],
        ["on the charge day", NOW],
        ["after the charge day", daysLater(2, NOW)],
      ])("is not sent %s", async (_name, now) => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED)
        expect(await remind(runId, now)).toBe("nothing")
        expect(await s.run(runId)).toMatchObject({ status: "scheduled", reminded_at: null, told_amount: null })
        expect(names(orderId)).toEqual([])
      })

      it.each<[string, Record<string, unknown>]>([
        ["the next run is to be skipped", { skip_next: true }],
        ["the order is paused", { status: "paused" }],
        ["the order is canceled", { status: "canceled" }],
      ])("is not sent when %s", async (_name, changes) => {
        const { orderId, runId } = await s.createOrder(changes, UNREMINDED)
        expect(await remind(runId)).toBe("nothing")
        expect((await s.run(runId)).status).toBe("scheduled")
        expect(names(orderId)).toEqual([])
      })

      it("is not sent while the switch is off, or to a business that is not approved", async () => {
        const { runId } = await s.createOrder({}, UNREMINDED)
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect(await remind(runId)).toBe("nothing")
        process.env.STANDING_ORDERS_ENABLED = "true"
        await s.setCompany("suspended")
        try {
          expect(await remind(runId)).toBe("nothing")
        } finally {
          await s.setCompany("approved")
        }
        expect((await s.run(runId)).status).toBe("scheduled")
      })

      it("holds the run when it cannot go ahead, and plans the next", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED, [
          { variant_id: s.w.retail.variantId, quantity: 1 },
        ])
        const { problem } = await estimateRun(container(), orderId)
        expect(problem).toEqual(expect.any(String))
        expect(await remind(runId)).toBe("hold")

        expect(await s.run(runId)).toMatchObject({ status: "held", last_error: problem, reminded_at: null, told_amount: null })
        const order = await s.order(orderId)
        expect(order.runs.filter(({ ship_on }) => ship_on !== SHIP_ON).map(({ status }) => status)).toEqual(["scheduled"])
        expect(names(orderId)).toEqual(["standing_order.held"])
        expect(s.events(orderId)[0].data).toMatchObject({ run_id: runId, reason: problem })

        await eventually(() => expect(sent("Standing Order Held").map(({ profile }) => profile.email).sort()).toEqual([NOTIFY, s.buyer.email].sort()))
        expect(sent("Standing Order Reminder")).toHaveLength(0)
      })
    })

    describe("after the reminder", () => {
      it("charges the prices told when the price rose since, never more", async () => {
        const { orderId, runId } = await s.createOrder({}, UNREMINDED, [
          { variant_id: s.w.wholesale.variantId, quantity: 5, held_amount: 60, held_until: "2999-01-01" },
        ])
        await remind(runId)
        expect(Number((await s.run(runId)).told_amount)).toBe(300)

        const { items } = await s.order(orderId)
        await s.service.updateStandingOrderItems({ id: items[0].id, held_amount: null, held_until: null })
        expect(await processRun(container(), runId, NOW)).toBe("adopt_order")
        const [placed] = await s.placed(runId)
        expect(placed.items.map((item) => Number(item.unit_price))).toEqual([60])
        expect(Number(placed.total)).toBe(300)
      })
    })

    describe("a suspended company", () => {
      const statuses = async (orderId: string) =>
        (await s.order(orderId)).runs.map(({ ship_on, status }) => [ship_on, status])

      it("pauses its orders once, ends their runs without a payment and plans nothing", async () => {
        const open = await s.createOrder({}, UNREMINDED)
        const reminded = await s.createOrder()
        const paying = await s.createOrder({}, { status: "processing", payment_intent_id: "pi_test_1" })
        const alreadyPaused = await s.createOrder({ status: "paused", paused_reason: "by the buyer" })
        const canceled = await s.createOrder({ status: "canceled", next_ship_on: null })

        await api.post(`/admin/companies/${s.buyer.companyId}/suspend`, { reason: "Unpaid" }, adminHeaders)
        await eventually(() => expect(names(open.orderId)).toEqual(["standing_order.paused"]))
        await eventually(() => expect(names(reminded.orderId)).toEqual(["standing_order.paused"]))
        await eventually(() => expect(names(paying.orderId)).toEqual(["standing_order.paused"]))

        for (const { orderId } of [open, reminded, paying]) {
          expect(await s.order(orderId)).toMatchObject({
            status: "paused",
            paused_reason: "company_suspended",
            next_ship_on: SHIP_ON,
          })
          expect(s.events(orderId)[0].data).toMatchObject({ id: orderId, reason: "company_suspended" })
        }
        expect(await statuses(open.orderId)).toEqual([[SHIP_ON, "skipped"]])
        expect(await statuses(reminded.orderId)).toEqual([[SHIP_ON, "skipped"]])
        // Money may be on its way: the run is left to its own processing.
        expect(await statuses(paying.orderId)).toEqual([[SHIP_ON, "processing"]])
        expect(await s.order(alreadyPaused.orderId)).toMatchObject({ status: "paused", paused_reason: "by the buyer" })
        expect(await s.order(canceled.orderId)).toMatchObject({ status: "canceled" })
        expect(names(alreadyPaused.orderId)).toEqual([])
        expect(names(canceled.orderId)).toEqual([])

        await eventually(() => expect(sent("Standing Order Paused").length).toBeGreaterThanOrEqual(6))
        expect(sent("Standing Order Paused").filter(({ profile }) => profile.email === NOTIFY)).toHaveLength(3)

        // The same event again changes and sends nothing more.
        await pauseOrdersOfCompany(container(), s.buyer.companyId)
        expect(names(open.orderId)).toEqual(["standing_order.paused"])

        // Reinstating the company leaves its orders paused.
        await api.post(`/admin/companies/${s.buyer.companyId}/reinstate`, {}, adminHeaders)
        await new Promise((resolve) => setTimeout(resolve, 1500))
        for (const { orderId } of [open, reminded, paying]) {
          expect(await s.order(orderId)).toMatchObject({ status: "paused", paused_reason: "company_suspended" })
        }
        expect(await statuses(open.orderId)).toEqual([[SHIP_ON, "skipped"]])
        expect(names(open.orderId)).toEqual(["standing_order.paused"])
      })
    })
  },
})
