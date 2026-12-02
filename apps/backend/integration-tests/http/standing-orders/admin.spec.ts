import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { STRIPE_PROVIDER } from "../../utils/fake-stripe"
import { adminStandingOrders } from "../../utils/admin-standing-orders"
import { TOTAL } from "../../utils/standing-order-world"
import { buildStoreWorld, fromToday, upcoming, type StoreWorld } from "../../utils/store-standing-orders"

jest.setTimeout(240 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let t: StoreWorld
    const admin = adminStandingOrders(api)
    const names = (orderId: string) => t.s.events(orderId).map(({ name }) => name)
    const ids = (answer: { data: any }) => answer.data.standing_orders.map(({ id }: { id: string }) => id)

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
      it("refuses a buyer's token and a request with no token on every route", async () => {
        const { orderId, runId } = await t.createUpcoming({}, { status: "held" })
        const buyer = t.s.buyer.headers
        const none = { headers: {} }
        const answers: { status: number }[] = []
        for (const headers of [buyer, none]) {
          answers.push(
            await admin.get("", headers),
            await admin.get(`/${orderId}`, headers),
            await admin.get(`/by-order/${orderId}`, headers),
            ...(await Promise.all(
              ["pause", "resume", "cancel"].map((action) => admin.post(`/${orderId}/${action}`, {}, headers)),
            )),
            await admin.post(`/runs/${runId}/retry`, {}, headers),
          )
        }
        expect(answers.map(({ status }) => status)).toEqual(Array(answers.length).fill(401))
        expect(await t.s.order(orderId)).toMatchObject({ status: "active" })
        expect((await t.s.run(runId)).status).toBe("held")
      })
    })

    describe("list", () => {
      it("filters by status, by business and by a search on the business or the buyer's email", async () => {
        const active = await t.createUpcoming()
        const paused = await t.createUpcoming({ status: "paused", paused_reason: "buyer" })
        const canceled = await t.createUpcoming({ status: "canceled", next_ship_on: null })
        const all = ids(await admin.get(""))
        expect(all).toEqual(expect.arrayContaining([active.orderId, paused.orderId, canceled.orderId]))

        expect(ids(await admin.get("?status=paused"))).toEqual(expect.arrayContaining([paused.orderId]))
        const onlyPaused = (await admin.get("?status=paused")).data.standing_orders
        expect(onlyPaused.every(({ status }: { status: string }) => status === "paused")).toBe(true)
        expect(ids(await admin.get("?status=paused"))).not.toContain(active.orderId)

        const mine = await admin.get(`?company_id=${t.s.buyer.companyId}`)
        expect(mine.data.count).toBe(all.length)
        expect(await admin.get(`?company_id=${t.other.companyId}`)).toMatchObject({ data: { count: 0 } })

        expect(ids(await admin.get("?q=Runs@Example"))).toEqual(expect.arrayContaining([active.orderId]))
        expect(ids(await admin.get("?q=test%20cafe"))).toEqual(expect.arrayContaining([active.orderId]))
        expect(await admin.get("?q=nobody-by-this-name")).toMatchObject({ data: { count: 0, standing_orders: [] } })
        // % and _ are plain characters in a search.
        expect(await admin.get("?q=%25")).toMatchObject({ data: { count: 0 } })
        expect((await admin.get("?status=weekly")).status).toBe(400)
        expect((await admin.get("?limit=100")).status).toBe(200)
        expect((await admin.get("?limit=101")).status).toBe(400)
      })

      it("pages, and shows each order's business, buyer, next date, cadence and last run", async () => {
        await t.createUpcoming({ status: "paused" })
        const { orderId } = await t.createUpcoming({}, { status: "held", last_error: "There is not enough stock." })
        const page = await admin.get("?limit=1&offset=0")
        expect(page.data).toMatchObject({ limit: 1, offset: 0 })
        expect(page.data.standing_orders).toHaveLength(1)
        expect(page.data.count).toBeGreaterThan(1)
        const found = (await admin.get(`?company_id=${t.s.buyer.companyId}&status=active&limit=100`)).data.standing_orders.find(
          ({ id }: { id: string }) => id === orderId,
        )
        expect(found).toMatchObject({
          status: "active",
          cadence_weeks: 4,
          ship_day: 2,
          next_ship_on: upcoming().shipOn,
          currency_code: "usd",
          company: { id: t.s.buyer.companyId, name: "Test Cafe" },
          customer: { id: t.s.buyer.customerId, email: "runs@example.com" },
          last_run: { ship_on: upcoming().shipOn, status: "held" },
        })
      })
    })

    describe("detail", () => {
      it("has the items with titles, the business, the buyer, the card and the runs newest first", async () => {
        const { orderId, runId } = await t.createUpcoming(
          { card_brand: "visa", card_last4: "4242", payment_method_id: "pm_good", provider_id: STRIPE_PROVIDER },
          {
            status: "held",
            last_error: "The total is more than the amount in the reminder.",
            payment_intent_id: "pi_seen",
            retry_on: fromToday(1),
          },
        )
        const older = await t.s.service.createStandingOrderRuns({
          standing_order_id: orderId,
          ship_on: fromToday(-60),
          status: "succeeded",
          order_id: "order_placed",
        })
        const { status, data } = await admin.get(`/${orderId}`)
        expect(status).toBe(200)
        expect(data.standing_order).toMatchObject({
          id: orderId,
          status: "active",
          currency_code: "usd",
          company: { id: t.s.buyer.companyId, name: "Test Cafe", status: "approved" },
          customer: { email: "runs@example.com" },
          card: { brand: "visa", last4: "4242" },
          items: [{ variant_id: t.s.w.wholesale.variantId, quantity: 5, product_title: expect.any(String), variant_title: expect.any(String) }],
        })
        expect(data.standing_order.runs.map(({ id }: { id: string }) => id)).toEqual([runId, older.id])
        expect(data.standing_order.runs[0]).toMatchObject({
          status: "held",
          ship_on: upcoming().shipOn,
          told_amount: TOTAL,
          last_error: "The total is more than the amount in the reminder.",
          payment_intent_id: "pi_seen",
          retry_on: fromToday(1),
          order_id: null,
          retryable: false,
        })
        expect(data.standing_order.runs[1]).toMatchObject({ status: "succeeded", order_id: "order_placed" })
        // Never the card itself or what the provider calls it.
        const text = JSON.stringify(data)
        for (const hidden of ["pm_good", STRIPE_PROVIDER, "payment_method_id", "provider_id"]) {
          expect(text).not.toContain(hidden)
        }
        expect((await admin.get("/sord_missing")).status).toBe(404)
      })

      it("says which actions the order allows", async () => {
        const can = async (orderId: string) => (await admin.get(`/${orderId}`)).data.standing_order.can
        const active = await t.createUpcoming()
        expect(await can(active.orderId)).toEqual({ pause: true, resume: false, cancel: true })
        const paused = await t.createUpcoming({ status: "paused" })
        expect(await can(paused.orderId)).toEqual({ pause: false, resume: true, cancel: true })
        await t.s.setCompany("suspended")
        try {
          expect(await can(paused.orderId)).toEqual({ pause: false, resume: false, cancel: true })
        } finally {
          await t.s.setCompany("approved")
        }
        const canceled = await t.createUpcoming({ status: "canceled", next_ship_on: null })
        expect(await can(canceled.orderId)).toEqual({ pause: false, resume: false, cancel: false })
      })

      it("finds the standing order an order started, and the run that placed an order", async () => {
        const { orderId } = await t.createUpcoming()
        const source = (await t.s.order(orderId)).source_order_id
        expect((await admin.get(`/by-order/${source}`)).data).toEqual({
          started: { id: orderId, status: "active" },
          placed_by: null,
        })
        const placed = await t.createUpcoming({}, { status: "succeeded", order_id: "order_by_run" })
        expect((await admin.get("/by-order/order_by_run")).data).toMatchObject({
          started: null,
          placed_by: { standing_order_id: placed.orderId, run_id: placed.runId, ship_on: upcoming().shipOn },
        })
        expect((await admin.get("/by-order/order_unrelated")).data).toEqual({ started: null, placed_by: null })
      })
    })

    describe("pause, resume and cancel", () => {
      it("pause ends the open run, plans nothing, and tells the buyer as the admin", async () => {
        const { orderId, runId } = await t.createUpcoming()
        const { status, data } = await admin.post(`/${orderId}/pause`)
        expect(status).toBe(200)
        expect(data.standing_order).toMatchObject({ status: "paused", paused_reason: "admin" })
        expect((await t.s.run(runId)).status).toBe("skipped")
        expect(names(orderId)).toEqual(["standing_order.paused"])
        expect(t.s.events(orderId)[0].data.reason).toBe("admin")
        // Again: nothing more is changed or told.
        expect((await admin.post(`/${orderId}/pause`)).status).toBe(200)
        expect(names(orderId)).toEqual(["standing_order.paused"])
        const canceled = await t.createUpcoming({ status: "canceled", next_ship_on: null })
        expect((await admin.post(`/${canceled.orderId}/pause`)).status).toBe(409)
      })

      it("resume needs an approved business, a card and the switch on", async () => {
        const noCard = await t.createUpcoming({ status: "paused", provider_id: STRIPE_PROVIDER, payment_method_id: null })
        expect((await admin.post(`/${noCard.orderId}/resume`)).status).toBe(409)

        const { orderId } = await t.createUpcoming({ status: "paused", paused_reason: "admin" })
        await t.s.setCompany("suspended")
        try {
          const refused = await admin.post(`/${orderId}/resume`)
          expect(refused.status).toBe(409)
          expect(refused.data.message).toMatch(/not approved/)
        } finally {
          await t.s.setCompany("approved")
        }
        process.env.STANDING_ORDERS_ENABLED = "false"
        expect((await admin.post(`/${orderId}/resume`)).status).toBe(409)
        process.env.STANDING_ORDERS_ENABLED = "true"
        expect((await t.s.order(orderId)).status).toBe("paused")

        const { status, data } = await admin.post(`/${orderId}/resume`)
        expect(status).toBe(200)
        expect(data.standing_order).toMatchObject({ status: "active", paused_reason: null })
        expect(data.standing_order.next_ship_on).toEqual(expect.any(String))
        expect((await admin.post(`/${orderId}/resume`)).status).toBe(409)
      })

      it("a buyer cannot resume what an admin paused, and the admin can", async () => {
        const { orderId } = await t.createUpcoming()
        expect((await admin.post(`/${orderId}/pause`)).status).toBe(200)
        const refused = await t.post(`/${orderId}/resume`)
        expect(refused.status).toBe(409)
        expect(refused.data.message).toMatch(/Guirui/)
        expect((await t.s.order(orderId)).status).toBe("paused")
        expect((await admin.post(`/${orderId}/resume`)).status).toBe(200)
      })

      it("cancel works with the switch off and from a suspended business, once", async () => {
        const { orderId, runId } = await t.createUpcoming()
        process.env.STANDING_ORDERS_ENABLED = "false"
        await t.s.setCompany("suspended")
        try {
          const { status, data } = await admin.post(`/${orderId}/cancel`)
          expect(status).toBe(200)
          expect(data.standing_order).toMatchObject({ status: "canceled", next_ship_on: null })
        } finally {
          await t.s.setCompany("approved")
        }
        expect((await t.s.run(runId)).status).toBe("skipped")
        expect((await admin.post(`/${orderId}/cancel`)).status).toBe(200)
        expect(names(orderId)).toEqual(["standing_order.canceled"])
        expect((await admin.post("/sord_missing/cancel")).status).toBe(404)
      })
    })
  },
})
