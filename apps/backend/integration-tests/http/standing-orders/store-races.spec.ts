import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { remindRun } from "../../../src/workflows/standing-order/remind-runs"
import { STRIPE_PROVIDER } from "../../utils/fake-stripe"
import { NEXT_SHIP_ON, NOW, SHIP_ON, UNIT } from "../../utils/standing-order-world"
import { stripeRunTools } from "../../utils/stripe-run-tools"
import { buildStoreWorld, type StoreWorld } from "../../utils/store-standing-orders"

jest.setTimeout(240 * 1000)

/** Four days before shipping, at noon in Los Angeles. */
const REMIND_AT = new Date("2027-01-09T20:00:00Z")
/** Long enough for a request that is not held by a lock to finish. */
const WAIT_MS = 1500

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Starts `work` and reports whether it was still waiting after a while. */
async function startAndWait<T>(work: () => Promise<T>): Promise<{ pending: Promise<T>; waited: boolean }> {
  let settled = false
  const pending = work().finally(() => {
    settled = true
  })
  await sleep(WAIT_MS)
  return { pending, waited: !settled }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let t: StoreWorld
    const container = () => getContainer()
    const tools = () => stripeRunTools(container, t.stripe, () => t.s)
    const statuses = async (orderId: string) =>
      (await t.s.order(orderId)).runs
        .map(({ ship_on, status }) => [ship_on, status])
        .sort(([a], [b]) => a.localeCompare(b))

    beforeAll(async () => {
      t = await buildStoreWorld({ api, container: container() })
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      t.stripe.reset()
      t.s.restore()
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    describe("the job charging a run", () => {
      /** Holds the job just after the card is charged, while `request` is sent. */
      const duringCharge = (request: () => Promise<{ status: number }>) => {
        let held: Promise<{ pending: Promise<{ status: number }>; waited: boolean }> | null = null
        t.stripe.after = async (name) => {
          if (name.startsWith("POST confirm") && !held) {
            held = startAndWait(request)
            await held
          }
        }
        return () => held!
      }

      it("and a cancel at the same moment: the charged run stands, nothing more is charged", async () => {
        const { orderId, runId } = await tools().create()
        const held = duringCharge(() => t.post(`/${orderId}/cancel`))
        expect(await tools().run(runId)).toBe("adopt_order")
        const { pending, waited } = await held()
        expect(waited).toBe(true)
        expect((await pending).status).toBe(200)

        expect(t.stripe.charges).toHaveLength(1)
        expect(await t.s.placed(runId)).toHaveLength(1)
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "succeeded"], [NEXT_SHIP_ON, "skipped"]])
        expect(await t.s.order(orderId)).toMatchObject({ status: "canceled", next_ship_on: null })
        const next = (await t.s.order(orderId)).runs.find(({ ship_on }) => ship_on === NEXT_SHIP_ON)
        expect(await tools().run(next.id, new Date("2027-02-08T20:00:00Z"))).toBe("nothing")
        expect(t.stripe.charges).toHaveLength(1)
      })

      it("after a cancel charges nothing", async () => {
        const { orderId, runId } = await tools().create()
        expect((await t.post(`/${orderId}/cancel`)).status).toBe(200)
        expect(await tools().run(runId)).toBe("nothing")
        await tools().expectNothingCharged(runId)
        expect(t.stripe.intents.size).toBe(0)
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "skipped"]])
      })

      it("and a skip at the same moment: the skip is refused and the next run stays", async () => {
        const { orderId, runId } = await tools().create()
        // The job has the run's lock and is about to store its cart: to the
        // buyer, the run still looks open.
        const service = t.s.service
        const real = service.updateStandingOrderRuns
        let held: ReturnType<typeof startAndWait<{ status: number }>> | null = null
        service.updateStandingOrderRuns = async (data: any, ...rest: unknown[]) => {
          if (data?.cart_id && !held) {
            held = startAndWait(() => t.post(`/${orderId}/skip`))
            await held
          }
          return real.call(service, data, ...rest)
        }
        try {
          expect(await tools().run(runId)).toBe("adopt_order")
        } finally {
          service.updateStandingOrderRuns = real
        }
        const { pending, waited } = await held!
        expect(waited).toBe(true)
        const refused = await pending
        expect(refused.status).toBe(409)
        expect(t.stripe.charges).toHaveLength(1)
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "succeeded"], [NEXT_SHIP_ON, "scheduled"]])
      })

      it("after a skip charges nothing", async () => {
        const { orderId, runId } = await tools().create()
        expect((await t.post(`/${orderId}/skip`)).status).toBe(200)
        expect(await tools().run(runId, NOW)).toBe("nothing")
        await tools().expectNothingCharged(runId)
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "skipped"], [NEXT_SHIP_ON, "scheduled"]])
      })
    })

    describe("an edit while the reminder runs", () => {
      const UNREMINDED = { status: "scheduled", reminded_at: null, told_amount: null }
      const edit = (orderId: string) => t.post(`/${orderId}`, { items: [{ variant_id: t.s.w.wholesale.variantId, quantity: 7 }] })

      const expectToldSeven = async (runId: string) => {
        const run = await t.s.run(runId)
        expect(run).toMatchObject({
          status: "reminded",
          told_lines: [{ variant_id: t.s.w.wholesale.variantId, quantity: 7, unit: UNIT }],
        })
        expect(Number(run.told_amount)).toBe(512.19)
      }

      it("waits for the reminder, then tells the buyer the new total", async () => {
        const { orderId, runId } = await t.s.createOrder({ provider_id: STRIPE_PROVIDER }, UNREMINDED)
        const service = t.s.service
        const real = service.updateStandingOrderRuns
        let held: ReturnType<typeof startAndWait<{ status: number }>> | null = null
        service.updateStandingOrderRuns = async (data: any, ...rest: unknown[]) => {
          if (data?.status === "reminded" && !held) {
            held = startAndWait(() => edit(orderId))
            await held
          }
          return real.call(service, data, ...rest)
        }
        try {
          expect(await remindRun(container(), runId, REMIND_AT)).toBe("reminded")
        } finally {
          service.updateStandingOrderRuns = real
        }
        const { pending, waited } = await held!
        expect(waited).toBe(true)
        expect((await pending).status).toBe(200)
        await expectToldSeven(runId)
      })

      it("holds the reminder until it is saved, which then tells the new items", async () => {
        const { orderId, runId } = await t.s.createOrder({}, UNREMINDED)
        const service = t.s.service
        const real = service.changeStandingOrder
        let held: ReturnType<typeof startAndWait<string>> | null = null
        service.changeStandingOrder = async (...args: unknown[]) => {
          held ??= startAndWait(() => remindRun(container(), runId, REMIND_AT))
          await held
          return real.apply(service, args)
        }
        try {
          expect((await edit(orderId)).status).toBe(200)
        } finally {
          service.changeStandingOrder = real
        }
        const { pending, waited } = await held!
        expect(waited).toBe(true)
        expect(await pending).toBe("reminded")
        await expectToldSeven(runId)
      })
    })
  },
})
