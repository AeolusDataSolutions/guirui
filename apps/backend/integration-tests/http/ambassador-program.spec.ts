import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../utils/admin"
import releaseAmbassadorPilotCampaign from "../../src/migration-scripts/release-2026-12-11-ambassador-pilot-campaign"
import {
  buildWholesaleWorld,
  createCart,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../utils/wholesale-world"

jest.setTimeout(240 * 1000)

const CODE = "MEIQI15"
const CART_FIELDS = "+email,+discount_total,+promotions.code"

// End to end for the ambassador programme: the release script, creating an
// ambassador (and its promotion) through the admin API, the code on a cart, the
// ask-to-join form, and the monthly report with delivery, refunds and payouts.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const attempt = (call: Promise<any>) =>
      call.then(
        (res) => ({ status: res.status, data: res.data, headers: res.headers }),
        (err) => {
          if (!err.response) {
            throw err
          }
          return { status: err.response.status, data: err.response.data, headers: err.response.headers }
        },
      )

    const createAmbassador = (body: Record<string, unknown> = {}) =>
      attempt(
        api.post(
          "/admin/ambassadors",
          {
            name: "Mei Qi",
            email: "meiqi@example.com",
            country: "US",
            code: CODE,
            ...body,
          },
          adminHeaders,
        ),
      )

    const placeOrder = async (email: string) => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email,
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.retail.variantId, quantity: 1 },
        w.retail.headers,
      )
      const applied = await api.post(
        `/store/carts/${cart.id}?fields=${CART_FIELDS}`,
        { promo_codes: [CODE] },
        w.retail.headers,
      )
      await prepareCartForCompletion({
        api,
        headers: w.retail.headers,
        cartId: cart.id,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      const done = (await api.post(`/store/carts/${cart.id}/complete`, {}, w.retail.headers)).data
      expect(done.type).toBe("order")
      return { order: done.order, applied: applied.data.cart }
    }

    // Marks the order's parcel as shipped and delivered, as the team does by hand.
    const deliver = async (orderId: string) => {
      const order = (await api.get(`/admin/orders/${orderId}`, adminHeaders)).data.order
      const items = order.items.map((item) => ({ id: item.id, quantity: item.quantity }))
      await api.post(`/admin/orders/${orderId}/fulfillments`, { items }, adminHeaders)
      const fulfilled = (
        await api.get(`/admin/orders/${orderId}?fields=*fulfillments`, adminHeaders)
      ).data.order
      const fulfillmentId = fulfilled.fulfillments[0].id
      await api.post(
        `/admin/orders/${orderId}/fulfillments/${fulfillmentId}/shipments`,
        { items, labels: [] },
        adminHeaders,
      )
      await api.post(
        `/admin/orders/${orderId}/fulfillments/${fulfillmentId}/mark-as-delivered`,
        {},
        adminHeaders,
      )
    }

    const daysFromNow = (days: number) =>
      new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

    const report = async (query: string) =>
      (await api.get(`/admin/ambassadors/report?${query}`, adminHeaders)).data.report

    const usdRow = (rep: any, code = CODE) =>
      rep.ambassadors
        .find((a) => a.ambassador.code === code)
        .currencies.find((c) => c.currency_code === "usd")

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      // What db:migrate does on a real deploy.
      await releaseAmbassadorPilotCampaign({ container })
    })

    it("creates the campaign once and leaves an existing one alone", async () => {
      const first = (await api.get("/admin/campaigns?campaign_identifier=ambassador-pilot", adminHeaders)).data
      expect(first.campaigns).toHaveLength(1)
      expect(first.campaigns[0]).toMatchObject({ name: "Ambassador pilot" })

      await api.post(
        `/admin/campaigns/${first.campaigns[0].id}`,
        { name: "Ambassador pilot (renamed)" },
        adminHeaders,
      )
      await releaseAmbassadorPilotCampaign({ container: getContainer() })
      const again = (await api.get("/admin/campaigns?campaign_identifier=ambassador-pilot", adminHeaders)).data
      expect(again.campaigns).toHaveLength(1)
      expect(again.campaigns[0].name).toBe("Ambassador pilot (renamed)")
    })

    it("creates the ambassador and a 15% promotion in the campaign", async () => {
      const res = await createAmbassador({ notes: "Met at the café" })
      expect(res.status).toBe(201)
      expect(res.data.ambassador).toMatchObject({
        name: "Mei Qi",
        email: "meiqi@example.com",
        country: "US",
        code: CODE,
        status: "active",
        payout_email: null,
        payout_to: "meiqi@example.com",
        promotion_status: "active",
        notes: "Met at the café",
      })

      const promotion = (
        await api.get(
          `/admin/promotions/${res.data.ambassador.promotion_id}?fields=*campaign,*application_method`,
          adminHeaders,
        )
      ).data.promotion
      expect(promotion).toMatchObject({
        code: CODE,
        status: "active",
        is_automatic: false,
        campaign: { campaign_identifier: "ambassador-pilot" },
        application_method: { type: "percentage", target_type: "order", value: 15 },
      })
      expect(promotion.metadata).toEqual({
        description: "Ambassador pilot: Mei Qi <meiqi@example.com>",
        ambassador_name: "Mei Qi",
        ambassador_email: "meiqi@example.com",
      })

      const list = (await api.get("/admin/ambassadors", adminHeaders)).data
      expect(list).toMatchObject({ count: 1, limit: 50, offset: 0 })
      expect(list.ambassadors[0]).toMatchObject({ code: CODE, promotion_status: "active" })
    })

    it("refuses a duplicate code, a taken promotion code and a bad code", async () => {
      await createAmbassador()
      const duplicate = await createAmbassador({ email: "other@example.com" })
      expect(duplicate.status).toBe(400)
      expect(duplicate.data.message).toContain("already belongs to ambassador Mei Qi")

      // MATCHA20 style: a promotion that exists but is not an ambassador.
      await api.post(
        "/admin/promotions",
        {
          code: "MATCHA20",
          type: "standard",
          status: "active",
          is_automatic: false,
          application_method: { type: "percentage", target_type: "order", allocation: "across", value: 20 },
        },
        adminHeaders,
      )
      const taken = await createAmbassador({ code: "matcha20" })
      expect(taken.status).toBe(400)
      expect(taken.data.message).toContain("promotion with the code MATCHA20 already exists")

      const bad = await createAmbassador({ code: "no spaces" })
      expect(bad.status).toBe(400)
    })

    it("refuses to create an ambassador when the campaign is missing", async () => {
      const campaigns = (await api.get("/admin/campaigns?campaign_identifier=ambassador-pilot", adminHeaders)).data.campaigns
      await api.delete(`/admin/campaigns/${campaigns[0].id}`, adminHeaders)
      const res = await createAmbassador()
      expect(res.status).toBe(400)
      expect(res.data.message).toContain('"ambassador-pilot" campaign does not exist')
      expect((await api.get("/admin/ambassadors", adminHeaders)).data.count).toBe(0)
    })

    it("puts a working code on a cart with an email, once per email", async () => {
      await createAmbassador()
      const { applied, order } = await placeOrder("friend@example.com")
      expect(applied.promotions.map((p) => p.code)).toEqual([CODE])
      expect(applied.discount_total).toBe(15)
      expect(order.discount_total).toBe(15)

      // The campaign budget: the same email gets no second ambassador discount.
      const cart = await createCart({ api, regionId: w.regionId, headers: w.retail.headers, email: "friend@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: w.retail.variantId, quantity: 1 }, w.retail.headers)
      const again = await api.post(
        `/store/carts/${cart.id}?fields=${CART_FIELDS}`,
        { promo_codes: [CODE] },
        w.retail.headers,
      )
      expect(again.data.cart.promotions).toEqual([])
    })

    it("ends an ambassador: the promotion goes inactive and the code stops working", async () => {
      const created = await createAmbassador()
      const id = created.data.ambassador.id

      const noOp = await attempt(api.post(`/admin/ambassadors/${id}`, {}, adminHeaders))
      expect(noOp.status).toBe(400)

      const edited = await api.post(
        `/admin/ambassadors/${id}`,
        { notes: "Updated", payout_email: "pay@example.com" },
        adminHeaders,
      )
      expect(edited.data.ambassador).toMatchObject({
        notes: "Updated",
        payout_email: "pay@example.com",
        payout_to: "pay@example.com",
        status: "active",
        promotion_status: "active",
      })

      const ended = await api.post(`/admin/ambassadors/${id}`, { status: "ended" }, adminHeaders)
      expect(ended.data.ambassador).toMatchObject({ status: "ended", promotion_status: "inactive" })

      const cart = await createCart({ api, regionId: w.regionId, headers: w.retail.headers, email: "late@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: w.retail.variantId, quantity: 1 }, w.retail.headers)
      const res = await attempt(
        api.post(`/store/carts/${cart.id}?fields=${CART_FIELDS}`, { promo_codes: [CODE] }, w.retail.headers),
      )
      expect((res.data.cart?.promotions ?? []).map((p) => p.code)).toEqual([])

      const back = await api.post(`/admin/ambassadors/${id}`, { status: "active" }, adminHeaders)
      expect(back.data.ambassador).toMatchObject({ status: "active", promotion_status: "active" })

      const missing = await attempt(api.post("/admin/ambassadors/amb_missing", { notes: "x" }, adminHeaders))
      expect(missing.status).toBe(404)
    })

    it("stores a store application, ignores bots and lets the team triage it", async () => {
      const body = {
        name: "Jordan Lee",
        email: "Jordan@Example.CA",
        country: "CA",
        where_you_share: "@jordan on Instagram",
        message: "Hello",
      }
      const ok = await attempt(api.post("/store/ambassador-application", body, w.retail.headers))
      expect(ok.status).toBe(201)
      expect(ok.data).toEqual({ received: true })

      const bot = await attempt(
        api.post("/store/ambassador-application", { ...body, email: "bot@example.com", company_website: "spam.example" }, w.retail.headers),
      )
      expect(bot.status).toBe(201)

      const invalid = await attempt(
        api.post("/store/ambassador-application", { ...body, country: "GB" }, w.retail.headers),
      )
      expect(invalid.status).toBe(400)

      const list = (await api.get("/admin/ambassador-applications", adminHeaders)).data
      expect(list.count).toBe(1)
      expect(list.applications[0]).toMatchObject({
        name: "Jordan Lee",
        email: "jordan@example.ca",
        country: "CA",
        where_you_share: "@jordan on Instagram",
        message: "Hello",
        status: "new",
      })

      const updated = await api.post(
        `/admin/ambassador-applications/${list.applications[0].id}`,
        { status: "invited" },
        adminHeaders,
      )
      expect(updated.data.application.status).toBe("invited")
      const filtered = (await api.get("/admin/ambassador-applications?status=new", adminHeaders)).data
      expect(filtered.count).toBe(0)
    })

    it("reports an order as pending, then eligible after delivery and the return window", async () => {
      const created = await createAmbassador()
      const { order } = await placeOrder("friend@example.com")
      // The ambassador's own order never counts.
      await createAmbassador({ name: "Zed", email: "zed@example.com", code: "ZED15" }).then(async () => {
        const own = await placeOwnOrder()
        expect(own.id).toBeDefined()
      })

      // Not shipped yet.
      const before = usdRow(await report(`as_of=${daysFromNow(90)}`))
      expect(before.eligible_orders).toEqual([])
      expect(before.pending_orders).toHaveLength(1)
      expect(before.pending_orders[0]).toMatchObject({
        order_id: order.id,
        reason: "not_shipped",
        net: 85,
        projected_commission: 12.75,
      })

      await deliver(order.id)

      // Delivered today: the window is still open for the next 30 days.
      const open = usdRow(await report(`as_of=${daysFromNow(10)}`))
      expect(open.eligible_orders).toEqual([])
      expect(open.pending_orders[0]).toMatchObject({
        order_id: order.id,
        reason: "in_return_window",
        delivered_at_source: "fulfillment",
      })

      const closed = await report(`as_of=${daysFromNow(45)}`)
      const row = usdRow(closed)
      expect(row.eligible_orders).toHaveLength(1)
      expect(row.eligible_orders[0]).toMatchObject({
        order_id: order.id,
        display_id: order.display_id,
        currency_code: "usd",
        net: 85,
        refunded: 0,
        commission: 12.75,
        delivered_at_source: "fulfillment",
      })
      expect(row.pending_orders).toEqual([])
      expect(row).toMatchObject({
        lifetime_commission: 12.75,
        total_paid: 0,
        balance: 12.75,
        threshold: 25,
        meets_threshold: false,
        payout_due: 0,
      })
      const entry = closed.ambassadors.find((a) => a.ambassador.id === created.data.ambassador.id)
      expect(entry).toMatchObject({ payout_method: "paypal", payout_to: "meiqi@example.com" })
      expect(entry.excluded.own_email).toBe(1)
    })

    // The ambassador orders with their own code on their own email.
    const placeOwnOrder = async () => {
      const cart = await createCart({ api, regionId: w.regionId, headers: w.retail.headers, email: "Meiqi@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: w.retail.variantId, quantity: 1 }, w.retail.headers)
      await api.post(`/store/carts/${cart.id}?fields=${CART_FIELDS}`, { promo_codes: [CODE] }, w.retail.headers)
      await prepareCartForCompletion({ api, headers: w.retail.headers, cartId: cart.id, shippingOptionId: w.wholesale.shippingOptionId })
      const done = (await api.post(`/store/carts/${cart.id}/complete`, {}, w.retail.headers)).data
      await deliver(done.order.id)
      return done.order
    }

    it("takes a refund off the net and rolls a payout into the balance", async () => {
      await createAmbassador()
      const kept = await placeOrder("kept@example.com")
      const refunded = await placeOrder("refunded@example.com")
      await deliver(kept.order.id)
      await deliver(refunded.order.id)

      // Capture and refund 42.5 (half the net of 85) on the second order.
      const payment = (
        await api.get(`/admin/orders/${refunded.order.id}?fields=*payment_collections,*payment_collections.payments`, adminHeaders)
      ).data.order.payment_collections[0].payments[0]
      await api.post(`/admin/payments/${payment.id}/capture`, {}, adminHeaders)
      await api.post(`/admin/payments/${payment.id}/refund`, { amount: 42.5 }, adminHeaders)

      const asOf = daysFromNow(45)
      const row = usdRow(await report(`as_of=${asOf}`))
      const byId = Object.fromEntries(row.eligible_orders.map((o) => [o.order_id, o]))
      expect(byId[kept.order.id]).toMatchObject({ net: 85, refunded: 0, commission: 12.75 })
      expect(byId[refunded.order.id]).toMatchObject({ net: 42.5, refunded: 42.5, commission: 6.38 })
      expect(row.lifetime_commission).toBe(19.13)
      expect(row.meets_threshold).toBe(false)

      // A payout is recorded against the ambassador and subtracted.
      const ambassadorId = (await api.get("/admin/ambassadors", adminHeaders)).data.ambassadors[0].id
      const payout = await attempt(
        api.post(
          `/admin/ambassadors/${ambassadorId}/payouts`,
          { period: asOf.slice(0, 7), amount: 10, currency_code: "USD", reference: "PP-1" },
          adminHeaders,
        ),
      )
      expect(payout.status).toBe(201)
      expect(payout.data.payout).toMatchObject({
        ambassador_id: ambassadorId,
        period: asOf.slice(0, 7),
        amount: 10,
        currency_code: "usd",
        reference: "PP-1",
      })
      const after = usdRow(await report(`as_of=${asOf}`))
      expect(after).toMatchObject({ total_paid: 10, balance: 9.13 })

      const badPayout = await attempt(
        api.post(`/admin/ambassadors/${ambassadorId}/payouts`, { period: "2026-13", amount: 10, currency_code: "usd" }, adminHeaders),
      )
      expect(badPayout.status).toBe(400)
      const unknown = await attempt(
        api.post("/admin/ambassadors/amb_missing/payouts", { period: "2026-12", amount: 10, currency_code: "usd" }, adminHeaders),
      )
      expect(unknown.status).toBe(404)
    })

    it("returns the same report as CSV and validates its query", async () => {
      await createAmbassador()
      const { order } = await placeOrder("friend@example.com")
      await deliver(order.id)
      const asOf = daysFromNow(45)

      const csv = await attempt(api.get(`/admin/ambassadors/report.csv?as_of=${asOf}`, adminHeaders))
      expect(csv.status).toBe(200)
      expect(csv.headers["content-type"]).toContain("text/csv")
      expect(csv.headers["content-disposition"]).toContain(`ambassador-report-${asOf}.csv`)
      const lines = String(csv.data).trim().split(/\r?\n/)
      expect(lines[0].startsWith("row_type,ambassador_id,")).toBe(true)
      expect(lines.some((line) => line.startsWith("summary,") && line.includes(CODE))).toBe(true)
      expect(lines.some((line) => line.startsWith("eligible_order,") && line.includes(order.id))).toBe(true)

      for (const query of ["period=2026-13", "as_of=2026-02-30", "period=2026-11&as_of=2026-11-30"]) {
        expect((await attempt(api.get(`/admin/ambassadors/report?${query}`, adminHeaders))).status).toBe(400)
      }
      const byPeriod = (await api.get("/admin/ambassadors/report?period=2099-01", adminHeaders)).data.report
      expect(byPeriod.period).toBe("2099-01")
      expect(usdRow(byPeriod).eligible_orders).toHaveLength(1)
    })

    it("requires an admin for every ambassador route", async () => {
      for (const path of ["/admin/ambassadors", "/admin/ambassadors/report", "/admin/ambassadors/report.csv", "/admin/ambassador-applications"]) {
        expect((await attempt(api.get(path))).status).toBe(401)
      }
      expect((await attempt(api.post("/admin/ambassadors", {}))).status).toBe(401)
    })
  },
})
