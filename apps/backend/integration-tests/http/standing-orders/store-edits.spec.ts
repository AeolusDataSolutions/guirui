import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { addDays, firstShipOn, followingShipOn, resumeShipOn } from "../../../src/utils/standing-order/dates"
import { estimateRun } from "../../../src/utils/standing-order/estimate"
import { REFUSALS } from "../../../src/workflows/standing-order/change"
import { processRun } from "../../../src/workflows/standing-order/process-run"
import { QUANTITY, TOTAL, UNIT } from "../../utils/standing-order-world"
import { buildStoreWorld, fromToday, today, upcoming, type StoreWorld } from "../../utils/store-standing-orders"

jest.setTimeout(240 * 1000)

const SEVEN = 512.19
/** An expected total no edit here comes near, where the total is not what is tested. */
const ANY = 100000
const ADDRESS = {
  first_name: "Ada",
  last_name: "Buyer",
  address_1: "9 Pine St",
  city: "Portland",
  province: "OR",
  postal_code: "97201",
  country_code: "US",
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let t: StoreWorld
    let variantId: string
    const line = (quantity: number, id = variantId) => ({ variant_id: id, quantity })
    const told = (quantity: number) => [{ variant_id: variantId, quantity, unit: UNIT }]
    const quantities = async (orderId: string) =>
      (await t.s.order(orderId)).items.map(({ quantity }) => Number(quantity))

    beforeAll(async () => {
      t = await buildStoreWorld({ api, container: getContainer() })
      variantId = t.s.w.wholesale.variantId
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      t.s.restore()
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    describe("items", () => {
      it("before the charge day replace what a reminded run was told with the new total", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { told_lines: told(QUANTITY) })
        const { status, data } = await t.post(`/${orderId}`, { items: [line(7)], expected_total: ANY })
        expect(status).toBe(200)
        expect(data.standing_order.runs[0]).toMatchObject({ id: runId, told_amount: SEVEN, told_lines: told(7) })
        const run = await t.s.run(runId)
        expect(run).toMatchObject({ status: "reminded", told_lines: told(7) })
        expect(Number(run.told_amount)).toBe(SEVEN)
        expect(await quantities(orderId)).toEqual([7])
      })

      it("before the reminder leave the run to be told later", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { status: "scheduled", reminded_at: null, told_amount: null })
        expect((await t.post(`/${orderId}`, { items: [line(7)], expected_total: ANY })).status).toBe(200)
        expect(await t.s.run(runId)).toMatchObject({ status: "scheduled", told_amount: null, told_lines: null })
        expect(await quantities(orderId)).toEqual([7])
      })

      it("from the charge day change only the following run", async () => {
        const shipOn = fromToday(1)
        const { orderId, runId } = await t.createUpcoming(
          { next_ship_on: shipOn },
          { ship_on: shipOn, told_lines: told(QUANTITY) },
        )
        expect((await t.post(`/${orderId}`, { items: [line(7)], expected_total: ANY })).status).toBe(200)
        const run = await t.s.run(runId)
        expect(run).toMatchObject({ status: "reminded", told_lines: told(QUANTITY) })
        expect(Number(run.told_amount)).toBe(TOTAL)

        expect(await processRun(getContainer(), runId, new Date())).toBe("adopt_order")
        const [placed] = await t.s.placed(runId)
        expect(placed.items.map((item) => Number(item.quantity))).toEqual([QUANTITY])
        expect(Number(placed.total)).toBe(TOTAL)
        const next = await estimateRun(getContainer(), orderId)
        expect(next).toMatchObject({ problem: null, total: SEVEN })
      })

      describe("on the charge day, the run keeps the prices it was told", () => {
        const heldOrder = async () => {
          const shipOn = fromToday(1)
          return t.createUpcoming(
            { next_ship_on: shipOn },
            { ship_on: shipOn, told_lines: [{ variant_id: variantId, quantity: QUANTITY, unit: 60 }], told_amount: 300 },
            [{ variant_id: variantId, quantity: QUANTITY, held_amount: 60, held_until: "2999-01-01" }],
          )
        }
        const expectChargedAtHeldPrice = async (runId: string) => {
          expect(await processRun(getContainer(), runId, new Date())).toBe("adopt_order")
          const [placed] = await t.s.placed(runId)
          expect(placed.items.map((item) => [Number(item.quantity), Number(item.unit_price)])).toEqual([[QUANTITY, 60]])
          expect(Number(placed.total)).toBe(300)
        }

        it("when an item is lowered for the following run", async () => {
          const { orderId, runId } = await heldOrder()
          expect((await t.post(`/${orderId}`, { items: [line(2)], expected_total: ANY })).status).toBe(200)
          await expectChargedAtHeldPrice(runId)
        })

        it("when an item is removed for the following run", async () => {
          const { orderId, runId } = await heldOrder()
          const { items } = await t.s.order(orderId)
          await t.s.service.deleteStandingOrderItems(items.map(({ id }) => id))
          await t.s.service.createStandingOrderItems({ standing_order_id: orderId, variant_id: "variant_other", quantity: 1 })
          await expectChargedAtHeldPrice(runId)
        })
      })

      it("refuse unknown, retail and sample variants, and save nothing", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { told_lines: told(QUANTITY) })
        for (const id of ["variant_missing", t.s.w.retail.variantId, t.sampleVariantId]) {
          const { status, data } = await t.post(`/${orderId}`, { items: [line(1, id)], expected_total: ANY })
          expect(status).toBe(400)
          expect(data.message).toEqual(expect.any(String))
        }
        expect(await quantities(orderId)).toEqual([QUANTITY])
        expect(await t.s.run(runId)).toMatchObject({ told_lines: told(QUANTITY) })
      })

      it("keep a held price when raised and take today's price when lowered", async () => {
        const { orderId } = await t.createUpcoming({}, {}, [
          { variant_id: variantId, quantity: 10, held_amount: 60, held_until: "2999-01-01" },
        ])
        await t.post(`/${orderId}`, { items: [line(12)], expected_total: ANY })
        let [item] = (await t.s.order(orderId)).items
        expect([Number(item.quantity), Number(item.held_amount), item.held_until]).toEqual([12, 60, "2999-01-01"])

        const { data } = await t.post(`/${orderId}`, { items: [line(5)], expected_total: ANY })
        ;[item] = (await t.s.order(orderId)).items
        expect([Number(item.quantity), Number(item.held_amount), item.held_until]).toEqual([5, UNIT, "2999-01-01"])
        expect(data.standing_order.runs[0].told_amount).toBe(TOTAL)
      })

      it("refuse a total above the one the buyer was shown, and save nothing", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { told_lines: told(QUANTITY) })
        const { status, data } = await t.post(`/${orderId}`, { items: [line(7)], expected_total: SEVEN - 0.01 })
        expect(status).toBe(409)
        expect(data.message).toBe(REFUSALS.totalRose)
        expect(await quantities(orderId)).toEqual([QUANTITY])
        const run = await t.s.run(runId)
        expect(run).toMatchObject({ told_lines: told(QUANTITY) })
        expect(Number(run.told_amount)).toBe(TOTAL)

        expect((await t.post(`/${orderId}`, { items: [line(7)], expected_total: SEVEN })).status).toBe(200)
        expect(Number((await t.s.run(runId)).told_amount)).toBe(SEVEN)
      })

      it("are refused with the switch off", async () => {
        const { orderId } = await t.createUpcoming()
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect((await t.post(`/${orderId}`, { items: [line(7)], expected_total: ANY })).status).toBe(409)
        expect((await t.post(`/${orderId}`, { day: 3 })).status).toBe(200)
        expect(await quantities(orderId)).toEqual([QUANTITY])
      })
    })

    describe("the body", () => {
      it.each<[string, Record<string, unknown>]>([
        ["weeks 3", { weeks: 3 }],
        ["day 5", { day: 5 }],
        ["quantity 0", { items: [{ variant_id: "v", quantity: 0 }], expected_total: ANY }],
        ["quantity 201", { items: [{ variant_id: "v", quantity: 201 }], expected_total: ANY }],
        ["a fraction", { items: [{ variant_id: "v", quantity: 1.5 }], expected_total: ANY }],
        ["a variant twice", { items: [{ variant_id: "v", quantity: 1 }, { variant_id: "v", quantity: 2 }], expected_total: ANY }],
        ["51 lines", { items: Array.from({ length: 51 }, (_, i) => ({ variant_id: `v${i}`, quantity: 1 })), expected_total: ANY }],
        ["no items", { items: [], expected_total: ANY }],
        ["items without the total the buyer was shown", { items: [{ variant_id: "v", quantity: 1 }] }],
        ["a negative total", { items: [{ variant_id: "v", quantity: 1 }], expected_total: -1 }],
        ["a total without items", { day: 1, expected_total: ANY }],
        ["nothing", {}],
        ["an unknown field", { status: "active" }],
        ["an address without a city", { shipping_address: { ...ADDRESS, city: "" } }],
      ])("is refused with %s", async (_name, body) => {
        const { orderId } = await t.createUpcoming()
        expect((await t.post(`/${orderId}`, body)).status).toBe(400)
        expect(await t.s.order(orderId)).toMatchObject({ cadence_weeks: 4, ship_day: 2, status: "active" })
      })
    })

    describe("cadence and ship day", () => {
      it("before the charge day count the new cadence from the shipment before, to be told again", async () => {
        const { shipOn } = upcoming()
        const { orderId, runId } = await t.createUpcoming({}, { told_lines: told(QUANTITY) })
        // Four weeks before this run, plus eight, on Wednesday: later, never earlier.
        const moved = firstShipOn(addDays(shipOn, -28), 8, 3)
        expect(moved > shipOn).toBe(true)
        const { data } = await t.post(`/${orderId}`, { day: 3, weeks: 8 })
        expect(data.standing_order).toMatchObject({ ship_day: 3, cadence_weeks: 8, next_ship_on: moved })
        expect(await t.s.run(runId)).toMatchObject({
          ship_on: moved,
          status: "scheduled",
          reminded_at: null,
          told_amount: null,
          told_lines: null,
        })
      })

      it("before the charge day bring a shorter cadence forward, at least 5 days away", async () => {
        const { orderId, runId } = await t.createUpcoming()
        const { data } = await t.post(`/${orderId}`, { weeks: 2 })
        const moved = resumeShipOn(today(), 2) > firstShipOn(addDays(upcoming().shipOn, -28), 2, 2)
          ? resumeShipOn(today(), 2)
          : firstShipOn(addDays(upcoming().shipOn, -28), 2, 2)
        expect(moved < upcoming().shipOn).toBe(true)
        expect(data.standing_order.next_ship_on).toBe(moved)
        expect((await t.s.run(runId)).ship_on).toBe(moved)
      })

      it("while a run is being charged apply from the run after it", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { status: "processing", cart_id: "cart_3" })
        expect((await t.post(`/${orderId}`, { weeks: 8, day: 1 })).status).toBe(200)
        const { shipOn } = upcoming()
        expect(await t.s.order(orderId)).toMatchObject({ cadence_weeks: 8, ship_day: 1, next_ship_on: shipOn })
        expect(await t.s.run(runId)).toMatchObject({ ship_on: shipOn, status: "processing" })

        await t.s.service.finishRun({ runId, today: today(), run: { status: "succeeded" } })
        const next = followingShipOn({ shipOn, weeks: 8, day: 1, today: today() })
        expect(next).toBe(addDays(shipOn, 8 * 7 - 1))
        expect((await t.s.order(orderId)).next_ship_on).toBe(next)
      })

      it("are refused once the order is canceled", async () => {
        const { orderId } = await t.createUpcoming({ status: "canceled", next_ship_on: null })
        expect((await t.post(`/${orderId}`, { day: 1 })).status).toBe(409)
      })
    })

    describe("the address", () => {
      it("is saved for runs not yet built, and a reminded run is told again", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { told_lines: told(2), told_amount: 1 })
        const { status } = await t.post(`/${orderId}`, { shipping_address: ADDRESS })
        expect(status).toBe(200)
        expect((await t.s.order(orderId)).shipping_address).toMatchObject({ ...ADDRESS, country_code: "us" })
        const run = await t.s.run(runId)
        expect(run.told_lines).toEqual(told(QUANTITY))
        expect(Number(run.told_amount)).toBe(TOTAL)
      })

      it("must be in the order's region and have a ZIP code tax can use", async () => {
        const { orderId } = await t.createUpcoming()
        expect((await t.post(`/${orderId}`, { shipping_address: { ...ADDRESS, country_code: "ca" } })).status).toBe(400)
        expect((await t.post(`/${orderId}`, { shipping_address: { ...ADDRESS, postal_code: "ABCDE" } })).status).toBe(400)
        expect((await t.s.order(orderId)).shipping_address).toMatchObject({ address_1: "1 Main St" })
      })
    })
  },
})
