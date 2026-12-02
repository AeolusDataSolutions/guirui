import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { addDays, resumeShipOn } from "../../../src/utils/standing-order/dates"
import { STRIPE_PROVIDER } from "../../utils/fake-stripe"
import { NEXT_SHIP_ON, SHIP_ON, TOTAL } from "../../utils/standing-order-world"
import { buildStoreWorld, fromToday, today, type StoreWorld } from "../../utils/store-standing-orders"

jest.setTimeout(240 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let t: StoreWorld
    const statuses = async (orderId: string) =>
      (await t.s.order(orderId)).runs
        .map(({ ship_on, status }) => [ship_on, status])
        .sort(([a], [b]) => a.localeCompare(b))
    const names = (orderId: string) => t.s.events(orderId).map(({ name }) => name)

    beforeAll(async () => {
      t = await buildStoreWorld({ api, container: getContainer() })
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      t.stripe.reset()
      t.s.restore()
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    describe("access", () => {
      it("needs a signed-in buyer on the wholesale site", async () => {
        expect((await t.get("", t.s.w.wholesale.headers)).status).toBe(401)
        const retail = { headers: { ...t.s.w.retail.headers.headers, Authorization: `Bearer ${t.s.buyer.token}` } }
        expect((await t.get("", retail)).status).toBe(403)
      })

      it("lists only the buyer's own orders", async () => {
        const { orderId } = await t.s.createOrder()
        expect((await t.get("")).data.standing_orders.map(({ id }) => id)).toContain(orderId)
        expect((await t.get("", t.other.headers)).data).toEqual({ standing_orders: [], count: 0 })
      })

      it("hides another business's order on every route", async () => {
        const { orderId } = await t.s.createOrder()
        const answers = await Promise.all([
          t.get(`/${orderId}`, t.other.headers),
          t.post(`/${orderId}`, { day: 1 }, t.other.headers),
          t.post(`/${orderId}/estimate`, { items: [{ variant_id: t.s.w.wholesale.variantId, quantity: 1 }] }, t.other.headers),
          ...["skip", "pause", "resume", "cancel"].map((action) => t.post(`/${orderId}/${action}`, {}, t.other.headers)),
          t.post(`/${orderId}/payment-method`, { payment_method_id: "pm_good" }, t.other.headers),
        ])
        expect(answers.map(({ status }) => status)).toEqual(Array(answers.length).fill(404))
        expect(await t.s.order(orderId)).toMatchObject({ status: "active", cadence_weeks: 4, ship_day: 2 })
      })

      it("refuses changes from a business that is not approved", async () => {
        const { orderId } = await t.s.createOrder()
        const items = [{ variant_id: t.s.w.wholesale.variantId, quantity: 1 }]
        for (const answer of [
          await t.post(`/${orderId}/skip`, {}, t.pending.headers),
          await t.post(`/${orderId}`, { day: 1 }, t.pending.headers),
          await t.post("/setup-intent", {}, t.pending.headers),
          await t.post("/estimate", { region_id: t.s.w.regionId, items }, t.pending.headers),
        ]) {
          expect(answer.status).toBe(403)
        }
        expect((await t.get("", t.pending.headers)).data.count).toBe(0)
      })

      it("never shows the payment, the cart or errors", async () => {
        const { orderId } = await t.s.createOrder(
          { card_brand: "visa", card_last4: "4242", payment_method_id: "pm_good", provider_id: STRIPE_PROVIDER },
          { cart_id: "cart_hidden", payment_intent_id: "pi_hidden", payment_session_id: "payses_hidden", last_error: "secret" },
        )
        const { status, data } = await t.get(`/${orderId}`)
        expect(status).toBe(200)
        expect(data.standing_order).toMatchObject({
          id: orderId,
          next_ship_on: SHIP_ON,
          next_charge_on: "2027-01-11",
          card: { brand: "visa", last4: "4242" },
          runs: [{ ship_on: SHIP_ON, status: "reminded", told_amount: TOTAL }],
        })
        const text = JSON.stringify(data)
        for (const hidden of ["cart_hidden", "pi_hidden", "payses_hidden", "secret", "pm_good", STRIPE_PROVIDER]) {
          expect(text).not.toContain(hidden)
        }
      })
    })

    describe("skip", () => {
      it("ends the next run skipped and plans the one a cadence later", async () => {
        const { orderId, runId } = await t.s.createOrder()
        const { status, data } = await t.post(`/${orderId}/skip`)
        expect(status).toBe(200)
        expect(data.standing_order.next_ship_on).toBe(NEXT_SHIP_ON)
        expect(await t.s.run(runId)).toMatchObject({ status: "skipped" })
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "skipped"], [NEXT_SHIP_ON, "scheduled"]])
      })

      it("is refused from the charge day, while a run is being charged, or with the switch off", async () => {
        const due = await t.s.createOrder({ next_ship_on: fromToday(1) }, { ship_on: fromToday(1) })
        expect(await t.post(`/${due.orderId}/skip`)).toMatchObject({ status: 409 })
        const charging = await t.s.createOrder({}, { status: "processing", cart_id: "cart_1" })
        expect(await t.post(`/${charging.orderId}/skip`)).toMatchObject({ status: 409 })
        const open = await t.s.createOrder()
        process.env.STANDING_ORDERS_ENABLED = "false"
        const off = await t.post(`/${open.orderId}/skip`)
        expect(off.status).toBe(409)
        expect(off.data.message).toMatch(/turned off/)
        for (const { runId } of [due, charging, open]) {
          expect((await t.s.run(runId)).status).not.toBe("skipped")
        }
      })
    })

    describe("pause and resume", () => {
      it("pause ends the open run, plans nothing and tells the buyer", async () => {
        const { orderId, runId } = await t.s.createOrder()
        expect((await t.post(`/${orderId}/pause`)).status).toBe(200)
        expect(await t.s.order(orderId)).toMatchObject({ status: "paused", paused_reason: "buyer" })
        expect(await t.s.run(runId)).toMatchObject({ status: "skipped" })
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "skipped"]])
        expect(names(orderId)).toEqual(["standing_order.paused"])
        expect((await t.post(`/${orderId}/pause`)).status).toBe(409)
      })

      it("resume plans the first ship day at least 5 days away", async () => {
        const { orderId } = await t.s.createOrder({ status: "paused", paused_reason: "buyer" }, { status: "skipped" })
        const shipOn = resumeShipOn(today(), 2)
        const { status, data } = await t.post(`/${orderId}/resume`)
        expect(status).toBe(200)
        expect(data.standing_order).toMatchObject({ status: "active", paused_reason: null, next_ship_on: shipOn })
        expect(await statuses(orderId)).toContainEqual([shipOn, "scheduled"])
        expect((await t.post(`/${orderId}/resume`)).status).toBe(409)
      })

      it("resume moves a week on when that day already had a run", async () => {
        const shipOn = resumeShipOn(today(), 2)
        const { orderId } = await t.s.createOrder(
          { status: "paused", paused_reason: "buyer", next_ship_on: shipOn },
          { ship_on: shipOn, status: "skipped" },
        )
        const { data } = await t.post(`/${orderId}/resume`)
        expect(data.standing_order.next_ship_on).toBe(addDays(shipOn, 7))
        expect(await statuses(orderId)).toEqual([
          [shipOn, "skipped"],
          [addDays(shipOn, 7), "scheduled"],
        ])
      })

      it("resume needs a card, the switch on and an approved business, again after a suspension", async () => {
        const noCard = await t.s.createOrder({ status: "paused", provider_id: STRIPE_PROVIDER, payment_method_id: null })
        expect((await t.post(`/${noCard.orderId}/resume`)).status).toBe(409)

        const { orderId } = await t.s.createOrder({ status: "paused", paused_reason: "company_suspended" })
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect((await t.post(`/${orderId}/resume`)).status).toBe(409)
        process.env.STANDING_ORDERS_ENABLED = "true"
        await t.s.setCompany("suspended")
        try {
          expect((await t.post(`/${orderId}/resume`)).status).toBe(403)
        } finally {
          await t.s.setCompany("approved")
        }
        expect((await t.post(`/${orderId}/resume`)).status).toBe(200)
        expect((await t.s.order(orderId)).status).toBe("active")
      })
    })

    describe("cancel", () => {
      it("works with the switch off and from a suspended business, at once and once", async () => {
        const { orderId, runId } = await t.s.createOrder()
        process.env.STANDING_ORDERS_ENABLED = "false"
        await t.s.setCompany("suspended")
        try {
          const { status, data } = await t.post(`/${orderId}/cancel`)
          expect(status).toBe(200)
          expect(data.standing_order).toMatchObject({ status: "canceled", next_ship_on: null })
        } finally {
          await t.s.setCompany("approved")
        }
        expect(await t.s.run(runId)).toMatchObject({ status: "skipped" })
        expect(await statuses(orderId)).toEqual([[SHIP_ON, "skipped"]])
        expect((await t.post(`/${orderId}/cancel`)).status).toBe(200)
        expect(names(orderId)).toEqual(["standing_order.canceled"])
      })

      it("leaves a run being charged to end on its own", async () => {
        const { orderId, runId } = await t.s.createOrder({}, { status: "processing", cart_id: "cart_2" })
        expect((await t.post(`/${orderId}/cancel`)).status).toBe(200)
        expect(await t.s.run(runId)).toMatchObject({ status: "processing" })
        expect(await t.s.order(orderId)).toMatchObject({ status: "canceled", next_ship_on: null })
      })
    })

    describe("card", () => {
      it("starts a card setup for the buyer's Stripe customer and answers only its secret", async () => {
        const { status, data } = await t.post("/setup-intent")
        expect(status).toBe(200)
        expect(data).toEqual({ client_secret: "seti_1_secret_fake" })
        expect(t.stripe.setups).toEqual([{ customer: "cus_1", usage: "off_session", payment_method_types: ["card"] }])
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect((await t.post("/setup-intent")).status).toBe(409)
        expect(t.stripe.setups).toHaveLength(1)
      })

      it("takes only a card of the buyer's own", async () => {
        const { orderId } = await t.s.createOrder()
        for (const id of ["pm_other", "pm_bank", "pm_missing"]) {
          const { status } = await t.post(`/${orderId}/payment-method`, { payment_method_id: id })
          expect(status).toBe(400)
        }
        expect(await t.s.order(orderId)).toMatchObject({ payment_method_id: null, card_last4: null })

        const { status, data } = await t.post(`/${orderId}/payment-method`, { payment_method_id: "pm_good" })
        expect(status).toBe(200)
        expect(data.standing_order.card).toEqual({ brand: "visa", last4: "4242" })
        expect(await t.s.order(orderId)).toMatchObject({
          provider_id: STRIPE_PROVIDER,
          payment_method_id: "pm_good",
          card_brand: "visa",
          card_last4: "4242",
        })
      })
    })

    describe("estimates", () => {
      const items = (quantity: number, variantId?: string) => [
        { variant_id: variantId ?? t.s.w.wholesale.variantId, quantity },
      ]

      it("prices a new standing order for the cart", async () => {
        const { status, data } = await t.post("/estimate", { region_id: t.s.w.regionId, items: items(5) })
        expect(status).toBe(200)
        expect(data).toEqual({ items: [{ variant_id: t.s.w.wholesale.variantId, quantity: 5, unit: 73.17 }], total: TOTAL })
        expect((await t.post("/estimate", { region_id: t.s.w.regionId, items: items(1, t.s.w.retail.variantId) })).status).toBe(400)
        expect((await t.post("/estimate", { region_id: "reg_missing", items: items(1) })).status).toBe(404)
      })

      it("prices new items for a standing order", async () => {
        const { orderId } = await t.s.createOrder()
        const { status, data } = await t.post(`/${orderId}/estimate`, { items: items(7) })
        expect(status).toBe(200)
        expect(data.total).toBe(512.19)
        expect((await t.post(`/${orderId}/estimate`, { items: items(1, t.sampleVariantId) })).status).toBe(400)
      })
    })
  },
})
