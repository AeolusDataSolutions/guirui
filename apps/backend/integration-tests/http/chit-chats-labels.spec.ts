import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import checkChitChatsStatuses from "../../src/jobs/chit-chats-status"
import { setupChitChats } from "../../src/scripts/chit-chats-setup"
import { adminHeaders, createAdminUser } from "../utils/admin"
import {
  FAKE_CLIENT_ID,
  FAKE_TOKEN,
  startFakeChitChats,
  type FakeChitChats,
} from "../utils/fake-chit-chats"
import { createApplicant } from "../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  placeWholesaleOrder,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../utils/wholesale-world"

jest.setTimeout(180 * 1000)

const CHIT_CHATS_ENV = [
  "CHIT_CHATS_CLIENT_ID",
  "CHIT_CHATS_API_TOKEN",
  "CHIT_CHATS_MODE",
  "CHIT_CHATS_BASE_URL",
] as const

const UNPAID =
  "This wholesale order has not been paid yet, so it cannot be fulfilled."

const PARCEL = {
  package_type: "parcel",
  weight_g: 300,
  length_cm: 20,
  width_cm: 15,
  height_cm: 8,
}

let fake: FakeChitChats
const savedEnv = new Map<string, string | undefined>()

// The runner builds the app in its own beforeAll, which reads CHIT_CHATS_* when
// the provider starts. This hook is registered first, so it runs first.
beforeAll(async () => {
  fake = await startFakeChitChats()
  for (const key of CHIT_CHATS_ENV) {
    savedEnv.set(key, process.env[key])
  }
  process.env.CHIT_CHATS_CLIENT_ID = FAKE_CLIENT_ID
  process.env.CHIT_CHATS_API_TOKEN = FAKE_TOKEN
  process.env.CHIT_CHATS_MODE = "sandbox"
  process.env.CHIT_CHATS_BASE_URL = fake.url
})

afterAll(async () => {
  await fake.close()
  for (const [key, value] of savedEnv) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const rejection = (request: Promise<unknown>) =>
      request.then(
        () => {
          throw new Error("Expected the request to be refused")
        },
        (error) => error.response as { status: number; data: { message: string } },
      )

    const productIdOf = async (handle: string): Promise<string> =>
      (await api.get(`/admin/products?handle=${handle}&fields=id`, adminHeaders)).data
        .products[0].id

    const createProduct = async (input: Record<string, unknown>) =>
      (
        await api.post(
          "/admin/products",
          {
            status: "published",
            sales_channels: [{ id: w.retail.channelId }],
            options: [{ title: "size", values: ["large"] }],
            hs_code: "0902109050",
            origin_country: "cn",
            ...input,
          },
          adminHeaders,
        )
      ).data.product

    const placeOrder = async (lines: { variantId: string; quantity: number }[], shippingOptionIds = [w.wholesale.shippingOptionId], promoCodes: string[] = []) => {
      const headers = w.retail.headers
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers,
        email: "buyer@example.com",
      })
      for (const { variantId, quantity } of lines) {
        await api.post(
          `/store/carts/${cart.id}/line-items`,
          { variant_id: variantId, quantity },
          headers,
        )
      }
      if (promoCodes.length) {
        await api.post(`/store/carts/${cart.id}/promotions`, { promo_codes: promoCodes }, headers)
      }
      await prepareCartForCompletion({
        api,
        headers,
        cartId: cart.id,
        shippingOptionId: shippingOptionIds[0],
      })
      for (const optionId of shippingOptionIds.slice(1)) {
        await api.post(
          `/store/carts/${cart.id}/shipping-methods`,
          { option_id: optionId },
          headers,
        )
      }
      const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, headers)).data
      if (completed.type !== "order") {
        throw new Error(`Cart did not complete: ${JSON.stringify(completed)}`)
      }
      return completed.order
    }

    const orderLine = (order) => order.items[0]

    const quote = async (order, quantity = orderLine(order).quantity, extra = {}) =>
      (
        await api.post(
          `/admin/orders/${order.id}/chit-chats/quotes`,
          { items: [{ id: orderLine(order).id, quantity }], parcel: PARCEL, ...extra },
          adminHeaders,
        )
      ).data.quote

    const buyBody = (order, shipmentId, quantity, overrides = {}) => ({
      shipment_id: shipmentId,
      postage_type: "ups_ground",
      expected_amount: "9.35",
      items: [{ id: orderLine(order).id, quantity }],
      ...overrides,
    })

    const buy = (order, body) =>
      api.post(`/admin/orders/${order.id}/chit-chats/labels`, body, adminHeaders)

    const panel = async (order) =>
      (await api.get(`/admin/orders/${order.id}/chit-chats`, adminHeaders)).data.chit_chats

    const fulfillmentsOf = async (order) =>
      (
        await api.get(
          `/admin/orders/${order.id}?fields=*fulfillments,*fulfillments.labels,items.detail.fulfilled_quantity`,
          adminHeaders,
        )
      ).data.order

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })

      // The release script looks for one zone that covers both countries.
      const { stock_location } = (
        await api.get(
          "/admin/stock-locations?fields=*fulfillment_sets,*fulfillment_sets.service_zones",
          adminHeaders,
        )
      ).data.stock_locations.map((location) => ({ stock_location: location }))[0]
      const set = stock_location.fulfillment_sets[0]
      await api.post(
        `/admin/fulfillment-sets/${set.id}/service-zones/${set.service_zones[0].id}`,
        {
          geo_zones: [
            { type: "country", country_code: "us" },
            { type: "country", country_code: "ca" },
          ],
        },
        adminHeaders,
      )
      for (const handle of ["retail-matcha", "wholesale-matcha"]) {
        await api.post(
          `/admin/products/${await productIdOf(handle)}`,
          { hs_code: "0902109050", origin_country: "cn" },
          adminHeaders,
        )
      }
      await setupChitChats(container)
    })

    beforeEach(() => {
      fake.requests.length = 0
    })

    describe("release script", () => {
      it("is idempotent and hides its option from the store", async () => {
        const again = await setupChitChats(getContainer())
        expect(again).toEqual({
          linkedProvider: false,
          createdOptionsForProfiles: [],
          updatedProducts: [],
        })

        const cart = await createCart({
          api,
          regionId: w.regionId,
          headers: w.retail.headers,
          email: "shopper@example.com",
        })
        await api.post(
          `/store/carts/${cart.id}/line-items`,
          { variant_id: w.retail.variantId, quantity: 1 },
          w.retail.headers,
        )
        const options = (
          await api.get(`/store/shipping-options?cart_id=${cart.id}`, w.retail.headers)
        ).data.shipping_options
        expect(options.length).toBeGreaterThan(0)
        expect(options.map((option) => option.name)).not.toContain("Chit Chats (staff)")

        const all = (await api.get("/admin/shipping-options?fields=name,provider_id", adminHeaders))
          .data.shipping_options
        expect(
          all.filter((option) => option.provider_id === "chit-chats_chit-chats").map((o) => o.name),
        ).toEqual(["Chit Chats (staff)"])
        expect(all.some((option) => option.provider_id === "manual_manual")).toBe(true)
      })
    })

    describe("panel", () => {
      it("returns the contract: items to ship and no labels yet", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 2 }])
        expect(await panel(order)).toEqual({
          enabled: true,
          mode: "sandbox",
          items: [
            {
              id: orderLine(order).id,
              title: "retail-matcha",
              sku: "retail-matcha-sku",
              quantity: 2,
              weight_g: null,
            },
          ],
          labels: [],
        })
      })

      it("says so when Chit Chats is not configured", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const token = process.env.CHIT_CHATS_API_TOKEN
        process.env.CHIT_CHATS_API_TOKEN = ""
        try {
          expect((await panel(order)).enabled).toBe(false)
          const refused = await rejection(
            api.post(
              `/admin/orders/${order.id}/chit-chats/quotes`,
              { items: [{ id: orderLine(order).id, quantity: 1 }], parcel: PARCEL },
              adminHeaders,
            ),
          )
          expect(refused.data.message).toMatch(/not configured/)
        } finally {
          process.env.CHIT_CHATS_API_TOKEN = token
        }
      })
    })

    describe("quote", () => {
      it("returns the shipment and rates cheapest first, and declares the order", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 2 }])
        const result = await quote(order)
        expect(result.shipment_id).toMatch(/^FAKE/)
        expect(result.rates.map((rate) => rate.postage_type)).toEqual(["ups_ground", "usps_ground"])
        expect(result.rates[0]).toEqual({
          postage_type: "ups_ground",
          description: "UPS Ground",
          delivery_time: "3-5 days",
          tracking: "Full tracking",
          amount_cad: "9.35",
          tariff_cad: "1.10",
        })
        const sent = fake.shipments.get(result.shipment_id)!.payload
        expect(sent).toMatchObject({
          order_id: order.id,
          country_code: "US",
          province_code: "WA",
          value_currency: "usd",
          weight: 300,
          postage_type: "unknown",
        })
        expect(sent.line_items[0]).toMatchObject({
          sku_code: "retail-matcha-sku",
          quantity: 2,
          hs_tariff_code: "0902109050",
          origin_country: "CN",
        })
        // Buying nothing costs nothing.
        expect(fake.requests.filter((r) => r.includes("/buy"))).toEqual([])
      })

      it("declares what was paid after a discount, not the list price", async () => {
        await api.post(
          "/admin/promotions",
          {
            code: "QUARTEROFF",
            type: "standard",
            status: "active",
            application_method: {
              type: "percentage",
              target_type: "items",
              allocation: "each",
              value: 25,
              max_quantity: 10,
            },
          },
          adminHeaders,
        )
        const order = await placeOrder(
          [{ variantId: w.retail.variantId, quantity: 2 }],
          undefined,
          ["QUARTEROFF"],
        )
        const result = await quote(order)
        const sent = fake.shipments.get(result.shipment_id)!.payload
        const paid = orderLine(order).unit_price * 0.75
        expect(sent.line_items[0].value_amount).toBe(paid.toFixed(2))
        expect(sent.value).toBe((paid * 2).toFixed(2))
      })

      it("replaces an earlier unpaid quote of the same order only", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const first = await quote(order)
        const second = await quote(order, 1, { replace_shipment_id: first.shipment_id })
        expect(fake.shipments.has(first.shipment_id)).toBe(false)
        expect(fake.shipments.has(second.shipment_id)).toBe(true)

        const other = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const refused = await rejection(
          api.post(
            `/admin/orders/${other.id}/chit-chats/quotes`,
            {
              items: [{ id: orderLine(other).id, quantity: 1 }],
              parcel: PARCEL,
              replace_shipment_id: second.shipment_id,
            },
            adminHeaders,
          ),
        )
        expect(refused.data.message).toMatch(/different order/)
        expect(fake.shipments.has(second.shipment_id)).toBe(true)
      })

      it("validates the body", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const refused = await rejection(
          api.post(
            `/admin/orders/${order.id}/chit-chats/quotes`,
            { items: [], parcel: { ...PARCEL, package_type: "crate" } },
            adminHeaders,
          ),
        )
        expect(refused.status).toBe(400)
      })

      it("refuses mixed shipping profiles in one label", async () => {
        const profile = (
          await api.post(
            "/admin/shipping-profiles",
            { name: "Second profile", type: "second" },
            adminHeaders,
          )
        ).data.shipping_profile
        const product = await createProduct({
          title: "second-product",
          handle: "second-product",
          shipping_profile_id: profile.id,
          variants: [
            {
              title: "v",
              sku: "second-sku",
              manage_inventory: false,
              options: { size: "large" },
              prices: [{ currency_code: "usd", amount: 50 }],
            },
          ],
        })
        const zone = (
          await api.get(
            "/admin/stock-locations?fields=*fulfillment_sets.service_zones",
            adminHeaders,
          )
        ).data.stock_locations[0].fulfillment_sets[0].service_zones[0]
        const secondOption = (
          await api.post(
            "/admin/shipping-options",
            {
              name: "Flat rate 2",
              service_zone_id: zone.id,
              shipping_profile_id: profile.id,
              provider_id: "manual_manual",
              price_type: "flat",
              type: { label: "Flat", description: "Flat rate", code: "flat" },
              prices: [{ currency_code: "usd", amount: 0 }],
            },
            adminHeaders,
          )
        ).data.shipping_option
        await setupChitChats(getContainer())

        const order = await placeOrder(
          [
            { variantId: w.retail.variantId, quantity: 1 },
            { variantId: product.variants[0].id, quantity: 1 },
          ],
          [w.wholesale.shippingOptionId, secondOption.id],
        )
        const refused = await rejection(
          api.post(
            `/admin/orders/${order.id}/chit-chats/quotes`,
            {
              items: order.items.map((item) => ({ id: item.id, quantity: 1 })),
              parcel: PARCEL,
            },
            adminHeaders,
          ),
        )
        expect(refused.data.message).toMatch(/different shipping profiles/)
        expect(fake.requests).toEqual([])
      })
    })

    describe("buy", () => {
      it("buys the label, fulfills the order and stores tracking", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 2 }])
        const q = await quote(order)
        const res = await buy(order, buyBody(order, q.shipment_id, 2))
        expect(res.data.fulfillment.id).toMatch(/^ful_/)

        const detail = await fulfillmentsOf(order)
        const ours = detail.fulfillments.find((f) => f.provider_id === "chit-chats_chit-chats")
        expect(ours.data).toEqual({
          chit_chats_shipment_id: q.shipment_id,
          postage_type: "ups_ground",
          carrier: "FakePost",
          amount_cad: "9.35",
        })
        expect(ours.labels).toEqual([
          expect.objectContaining({
            tracking_number: `TRACK${q.shipment_id}`,
            tracking_url: `https://track.example.test/${q.shipment_id}`,
            label_url: "",
          }),
        ])
        expect(String(detail.items[0].detail.fulfilled_quantity)).toBe("2")
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/buy`)).toBe(1)

        const shown = await panel(order)
        expect(shown.items).toEqual([])
        expect(shown.labels).toEqual([
          {
            fulfillment_id: res.data.fulfillment.id,
            shipment_id: q.shipment_id,
            status: "ready",
            postage_type: "ups_ground",
            amount_cad: "9.35",
            tracking_number: `TRACK${q.shipment_id}`,
            tracking_url: `https://track.example.test/${q.shipment_id}`,
            label_pdf_url: `https://label.example.test/${q.shipment_id}.pdf`,
            shipped: false,
            unavailable: false,
          },
        ])
      })

      it("takes stock out of the warehouse", async () => {
        const location = (await api.get("/admin/stock-locations", adminHeaders)).data
          .stock_locations[0]
        const profile = (await api.get("/admin/shipping-profiles", adminHeaders)).data
          .shipping_profiles[0]
        const product = await createProduct({
          title: "stocked",
          handle: "stocked",
          shipping_profile_id: profile.id,
          variants: [
            {
              title: "v",
              sku: "stocked-sku",
              manage_inventory: true,
              options: { size: "large" },
              prices: [{ currency_code: "usd", amount: 40 }],
            },
          ],
        })
        const variant = (
          await api.get(
            `/admin/products/${product.id}/variants/${product.variants[0].id}?fields=*inventory_items`,
            adminHeaders,
          )
        ).data.variant
        const inventoryItemId = variant.inventory_items[0].inventory_item_id
        await api.post(
          `/admin/inventory-items/${inventoryItemId}/location-levels`,
          { location_id: location.id, stocked_quantity: 10 },
          adminHeaders,
        )
        const stocked = async () =>
          Number(
            (
              await api.get(
                `/admin/inventory-items/${inventoryItemId}?fields=*location_levels`,
                adminHeaders,
              )
            ).data.inventory_item.location_levels[0].stocked_quantity,
          )

        const order = await placeOrder([{ variantId: product.variants[0].id, quantity: 2 }])
        expect(await stocked()).toBe(10)
        const q = await quote(order)
        await buy(order, buyBody(order, q.shipment_id, 2))
        expect(await stocked()).toBe(8)
      })

      it("refuses when the price changed, buying and fulfilling nothing", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const q = await quote(order)
        fake.reprice(q.shipment_id, "ups_ground", "10.40")
        const refused = await rejection(buy(order, buyBody(order, q.shipment_id, 1)))
        expect(refused.data.message).toMatch(/price changed from 9.35 to 10.40/)
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/buy`)).toBe(0)
        expect((await fulfillmentsOf(order)).fulfillments).toEqual([])
        expect((await panel(order)).items).toHaveLength(1)
      })

      it("refuses a second purchase of the same quote", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 2 }])
        const q = await quote(order, 1)
        await buy(order, buyBody(order, q.shipment_id, 1))
        const again = await rejection(buy(order, buyBody(order, q.shipment_id, 1)))
        expect(again.data.message).toMatch(/already used/)
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/buy`)).toBe(1)
        expect((await fulfillmentsOf(order)).fulfillments).toHaveLength(1)

        // Once every unit is fulfilled the order itself refuses.
        const rest = await quote(order, 1)
        await buy(order, buyBody(order, rest.shipment_id, 1))
        const full = await rejection(buy(order, buyBody(order, rest.shipment_id, 1)))
        expect(full.data.message).toMatch(/Only 0 of/)
        expect(fake.count(`PATCH /shipments/${rest.shipment_id}/buy`)).toBe(1)
      })

      it("buys once on a double click and does not refund the first label", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const q = await quote(order)
        fake.delayBuy(300)
        const body = buyBody(order, q.shipment_id, 1)
        const results = await Promise.allSettled([buy(order, body), buy(order, body)])
        fake.delayBuy(0)
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
        expect(results.filter((r) => r.status === "rejected")).toHaveLength(1)
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/buy`)).toBe(1)
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/refund`)).toBe(0)
        expect(fake.shipments.get(q.shipment_id)!.status).toBe("ready")
        expect((await fulfillmentsOf(order)).fulfillments).toHaveLength(1)
      })

      it("passes on a not-enough-credit message and leaves the order unfulfilled", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const q = await quote(order)
        fake.failNextBuy(400, "Not enough credit to buy this postage")
        const refused = await rejection(buy(order, buyBody(order, q.shipment_id, 1)))
        expect(refused.data.message).toBe("Chit Chats: Not enough credit to buy this postage")
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/refund`)).toBe(0)
        expect((await fulfillmentsOf(order)).fulfillments).toEqual([])
      })

      it("fails cleanly when the purchase fails at Chit Chats", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const q = await quote(order)
        fake.failNextPurchase()
        const refused = await rejection(buy(order, buyBody(order, q.shipment_id, 1)))
        expect(refused.data.message).toMatch(new RegExp(`${q.shipment_id}.*Nothing was charged`))
        expect((await fulfillmentsOf(order)).fulfillments).toEqual([])
      })

      it("refuses the stock Fulfill dialog, which cannot choose a rate", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const options = (await api.get("/admin/shipping-options?fields=id,provider_id", adminHeaders))
          .data.shipping_options
        const staff = options.find((option) => option.provider_id === "chit-chats_chit-chats")
        const refused = await rejection(
          api.post(
            `/admin/orders/${order.id}/fulfillments`,
            {
              items: [{ id: orderLine(order).id, quantity: 1 }],
              shipping_option_id: staff.id,
            },
            adminHeaders,
          ),
        )
        expect(refused.data.message).toMatch(/Chit Chats panel on the order page/)
        expect((await fulfillmentsOf(order)).fulfillments).toEqual([])
      })
    })

    describe("cancel", () => {
      it("refunds the label when the fulfillment is canceled", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const q = await quote(order)
        const { fulfillment } = (await buy(order, buyBody(order, q.shipment_id, 1))).data
        await api.post(
          `/admin/orders/${order.id}/fulfillments/${fulfillment.id}/cancel`,
          {},
          adminHeaders,
        )
        expect(fake.count(`PATCH /shipments/${q.shipment_id}/refund`)).toBe(1)
        const detail = await fulfillmentsOf(order)
        expect(detail.fulfillments[0].canceled_at).toBeTruthy()
        expect((await panel(order)).labels).toEqual([])
        expect((await panel(order)).items).toHaveLength(1)
      })

      it("blocks the cancel when the refund fails, then lets it through", async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 1 }])
        const q = await quote(order)
        const { fulfillment } = (await buy(order, buyBody(order, q.shipment_id, 1))).data
        const cancel = () =>
          api.post(
            `/admin/orders/${order.id}/fulfillments/${fulfillment.id}/cancel`,
            {},
            adminHeaders,
          )

        fake.failNextRefund(400, "This label can no longer be refunded")
        const refused = await rejection(cancel())
        expect(refused.data.message).toBe("Chit Chats: This label can no longer be refunded")
        expect((await fulfillmentsOf(order)).fulfillments[0].canceled_at).toBeFalsy()
        expect((await panel(order)).labels).toHaveLength(1)

        await cancel()
        expect((await fulfillmentsOf(order)).fulfillments[0].canceled_at).toBeTruthy()
      })
    })

    describe("status check", () => {
      const bought = async () => {
        const order = await placeOrder([{ variantId: w.retail.variantId, quantity: 2 }])
        const q = await quote(order)
        await buy(order, buyBody(order, q.shipment_id, 2))
        const check = async (status: string) => {
          fake.shipments.get(q.shipment_id)!.status = status
          await checkChitChatsStatuses(getContainer())
          return (
            await api.get(
              `/admin/orders/${order.id}?fields=fulfillment_status,*fulfillments,*fulfillments.labels,*items.detail`,
              adminHeaders,
            )
          ).data.order
        }
        return { check, shipmentId: q.shipment_id }
      }

      it("follows a parcel from label to delivery and keeps its tracking", async () => {
        const { check, shipmentId } = await bought()
        expect((await check("ready")).fulfillments[0].shipped_at).toBeFalsy()

        const shipped = await check("received")
        expect(shipped.fulfillment_status).toBe("shipped")
        expect(shipped.fulfillments[0].labels).toEqual([
          expect.objectContaining({ tracking_number: `TRACK${shipmentId}` }),
        ])
        const shippedAt = shipped.fulfillments[0].shipped_at
        expect((await check("in_transit")).fulfillments[0].shipped_at).toBe(shippedAt)

        const delivered = await check("delivered")
        expect(delivered.fulfillment_status).toBe("delivered")
        expect(delivered.fulfillments[0].delivered_at).toBeTruthy()
        expect(Number(delivered.items[0].detail.delivered_quantity)).toBe(2)

        // A finished parcel is not asked about again.
        fake.requests.length = 0
        await checkChitChatsStatuses(getContainer())
        expect(fake.count(`GET /shipments/${shipmentId}`)).toBe(0)
      })

      it("records shipped and delivered together when it only sees the end", async () => {
        const { check } = await bought()
        const order = await check("delivered")
        expect(order.fulfillment_status).toBe("delivered")
        expect(order.fulfillments[0].shipped_at).toBeTruthy()
      })

      it("changes nothing on a delivery problem", async () => {
        const { check } = await bought()
        const order = await check("exception")
        expect(order.fulfillment_status).toBe("fulfilled")
      })
    })

    describe("unpaid wholesale orders", () => {
      it("refuses quotes and labels until the payment is captured", async () => {
        const buyer = await createApplicant({ api, world: w, email: "pay@example.com" })
        await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)
        const order = await placeWholesaleOrder({ api, container: getContainer(), w, buyer })

        const quoteRefused = await rejection(
          api.post(
            `/admin/orders/${order.id}/chit-chats/quotes`,
            { items: [{ id: orderLine(order).id, quantity: 1 }], parcel: PARCEL },
            adminHeaders,
          ),
        )
        expect(quoteRefused).toMatchObject({ status: 400, data: { message: UNPAID } })

        const labelRefused = await rejection(
          buy(order, buyBody(order, "FAKE1", 1)),
        )
        expect(labelRefused).toMatchObject({ status: 400, data: { message: UNPAID } })
        expect(fake.requests).toEqual([])
      })
    })
  },
})
