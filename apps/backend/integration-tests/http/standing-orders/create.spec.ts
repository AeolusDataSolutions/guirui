import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { COMPANY_MODULE } from "../../../src/modules/company"
import { STANDING_ORDER_MODULE } from "../../../src/modules/standing-order"
import { estimateRun } from "../../../src/utils/standing-order/estimate"
import { firstShipOn, todayIn } from "../../../src/utils/standing-order/dates"
import { CONSENT_VERSION } from "../../../src/utils/standing-order/choice"
import { createStandingOrderFromOrder } from "../../../src/workflows/standing-order/create-from-order"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(180 * 1000)

const CHOICE = { weeks: 4, day: 1, consent_version: CONSENT_VERSION }
const LADDER_B = [
  { min_quantity: 1, max_quantity: 9, amount: 40 },
  { min_quantity: 10, max_quantity: null, amount: 36 },
]

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let buyer: Awaited<ReturnType<typeof createApplicant>>
    let variantA: string
    let variantB: string
    let sampleA: string
    let sampleB: string
    let unpublished: string
    let noStock: string
    let unpriced: string
    let retailOnly: string
    let profileId: string

    const container = () => getContainer()
    const service = () => container().resolve(STANDING_ORDER_MODULE) as any
    const query = () => container().resolve(ContainerRegistrationKeys.QUERY)
    const lockJobs: Record<string, Promise<unknown>[]> = {}
    const emitted: { name: string; data: { id: string; order_id?: string; reason?: string } }[] = []
    /** The Not Started notices emitted for a placed order. */
    const notStarted = (orderId: string) =>
      emitted
        .filter(({ name, data }) => name === "standing_order.not_started" && data.order_id === orderId)
        .map(({ data }) => data)
    /** Calls the handler again and answers the Not Started notices that call emitted. */
    const notStartedBy = async (orderId: string, stripe?: Parameters<typeof createStandingOrderFromOrder>[2]) => {
      const before = notStarted(orderId).length
      expect(await createStandingOrderFromOrder(container(), orderId, stripe)).toBeNull()
      return notStarted(orderId).slice(before)
    }

    const rowsFor = async (orderId: string) =>
      service().listStandingOrders({ source_order_id: orderId }, { relations: ["items", "runs"] })
    const startedEvents = async (orderId: string) => {
      const ids = (await rowsFor(orderId)).map(({ id }) => id)
      return emitted.filter(({ name, data }) => name === "standing_order.started" && ids.includes(data.id))
    }
    /** Waits until every handler that took the order's lock has finished. */
    const settled = async (orderId: string) => {
      const key = `standing-order-create-${orderId}`
      for (let tries = 0; tries < 100 && !lockJobs[key]?.length; tries++) {
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      await Promise.allSettled(lockJobs[key] ?? [])
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    const clear = async (orderId: string) => {
      const rows = await rowsFor(orderId)
      if (rows.length) {
        await service().deleteStandingOrders(rows.map(({ id }) => id))
      }
    }

    const createProduct = async ({
      handle,
      price,
      status = "published",
      channelId = w.wholesale.channelId,
      metadata,
      manageInventory = false,
      listPrices = [{ min_quantity: 1, max_quantity: null as number | null, amount: price }],
      inList = true,
    }: {
      handle: string
      price: number
      status?: string
      channelId?: string
      metadata?: Record<string, unknown>
      manageInventory?: boolean
      listPrices?: { min_quantity: number; max_quantity: number | null; amount: number }[]
      inList?: boolean
    }): Promise<string> => {
      const { product } = (
        await api.post(
          "/admin/products",
          {
            title: handle,
            handle,
            status,
            metadata,
            shipping_profile_id: profileId,
            sales_channels: [{ id: channelId }],
            options: [{ title: "size", values: ["large"] }],
            variants: [
              {
                title: `${handle} variant`,
                sku: `${handle}-sku`,
                manage_inventory: manageInventory,
                options: { size: "large" },
                prices: [{ currency_code: "usd", amount: 100 }],
              },
            ],
          },
          adminHeaders,
        )
      ).data
      const variantId = product.variants[0].id
      if (inList) {
        await api.post(
          `/admin/price-lists/${w.wholesale.priceListId}/prices/batch`,
          {
            create: listPrices.map(({ max_quantity, ...step }) => ({
              ...step,
              ...(max_quantity ? { max_quantity } : {}),
              variant_id: variantId,
              currency_code: "usd",
            })),
          },
          adminHeaders,
        )
      }
      return variantId
    }

    const placeOrder = async (
      lines: { variant_id: string; quantity: number }[],
      metadata: Record<string, unknown> = { standing_order: CHOICE },
    ) => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: buyer.headers,
        email: buyer.email,
      })
      await api.post(`/store/carts/${cart.id}`, { metadata }, buyer.headers)
      for (const line of lines) {
        await api.post(`/store/carts/${cart.id}/line-items`, line, buyer.headers)
      }
      await prepareCartForCompletion({
        api,
        headers: buyer.headers,
        cartId: cart.id,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, buyer.headers)).data
      expect(completed.type).toBe("order")
      return { order: completed.order, cartId: cart.id as string }
    }

    const payments = async (orderId: string) => {
      const { data } = await query().graph({
        entity: "order",
        fields: ["payment_collections.payments.id"],
        filters: { id: orderId },
      })
      return (data[0] as any).payment_collections.flatMap(({ payments }) => payments.map(({ id }) => id))
    }
    const setPayment = async (orderId: string, providerId: string, data: unknown) => {
      const pg = container().resolve(ContainerRegistrationKeys.PG_CONNECTION)
      await pg.raw("update payment set provider_id = ?, data = ?::jsonb where id = any(?)", [
        providerId,
        JSON.stringify(data),
        await payments(orderId),
      ])
    }
    const cartCount = async () => (await query().graph({ entity: "cart", fields: ["id"] })).data.length

    beforeAll(async () => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      const c = container()
      await createAdminUser(adminHeaders, c)
      w = await buildWholesaleWorld({ api, adminHeaders, container: c })
      profileId = (await api.get("/admin/shipping-profiles", adminHeaders)).data.shipping_profiles[0].id

      variantA = w.wholesale.variantId
      variantB = await createProduct({ handle: "ladder-matcha", price: 40, listPrices: LADDER_B })
      sampleA = await createProduct({ handle: "sample-a", price: 0, metadata: { kind: "sample" } })
      sampleB = await createProduct({ handle: "sample-b", price: 0, metadata: { kind: "sample" } })
      unpublished = await createProduct({ handle: "draft-matcha", price: 50, status: "draft" })
      noStock = await createProduct({ handle: "no-stock-matcha", price: 50, manageInventory: true })
      unpriced = await createProduct({ handle: "unpriced-matcha", price: 50, inList: false })
      retailOnly = w.retail.variantId

      buyer = await createApplicant({ api, world: w, email: "standing@example.com" })
      await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)

      const locking = c.resolve(Modules.LOCKING) as any
      const execute = locking.execute.bind(locking)
      locking.execute = (keys: string, ...rest: unknown[]) => {
        const job = execute(keys, ...rest)
        ;(lockJobs[keys] ??= []).push(job)
        return job
      }
      const bus = c.resolve(Modules.EVENT_BUS) as any
      const emit = bus.emit.bind(bus)
      bus.emit = (message: any, ...rest: unknown[]) => {
        ;[message].flat().forEach((one) => emitted.push(one))
        return emit(message, ...rest)
      }
    })

    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    describe("a valid choice", () => {
      let orderId: string
      let cartId: string
      let created: any

      beforeAll(async () => {
        const placed = await placeOrder([
          { variant_id: variantA, quantity: 5 },
          { variant_id: variantB, quantity: 10 },
          { variant_id: sampleA, quantity: 1 },
        ])
        orderId = placed.order.id
        cartId = placed.cartId
        await settled(orderId)
        ;[created] = await rowsFor(orderId)
      })

      it("starts one standing order from the placed order, without the sample", async () => {
        expect(await rowsFor(orderId)).toHaveLength(1)
        const orderedOn = todayIn(new Date(created.consented_at))
        const shipOn = firstShipOn(orderedOn, 4, 1)
        expect(created).toMatchObject({
          customer_id: buyer.customerId,
          company_id: buyer.companyId,
          source_order_id: orderId,
          region_id: w.regionId,
          currency_code: "usd",
          status: "active",
          cadence_weeks: 4,
          ship_day: 1,
          next_ship_on: shipOn,
          provider_id: "pp_system_default",
          payment_method_id: null,
          consent_version: CONSENT_VERSION,
          shipping_address: expect.objectContaining({ address_1: "1 Main St", country_code: "us" }),
        })
        expect(created.shipping_address).not.toHaveProperty("id")
        expect(created.items.map((item) => [item.variant_id, item.quantity, Number(item.held_amount)]).sort())
          .toEqual([[variantA, 5, 73.17], [variantB, 10, 36]].sort())
        expect(created.items.every((item) => item.held_until > orderedOn)).toBe(true)
        expect(created.runs).toHaveLength(1)
        expect(created.runs[0]).toMatchObject({ ship_on: shipOn, status: "scheduled", told_amount: null })
      })

      it("emits Started once, with the new id", async () => {
        const started = await startedEvents(orderId)
        expect(started.map(({ data }) => data)).toEqual([{ id: created.id }])
      })

      it("creates nothing more when the event is replayed", async () => {
        expect(await createStandingOrderFromOrder(container(), orderId)).toBeNull()
        expect(await rowsFor(orderId)).toHaveLength(1)
        expect(await startedEvents(orderId)).toHaveLength(1)
      })

      it("creates one when handlers run at the same time", async () => {
        await clear(orderId)
        const results = await Promise.all(
          Array.from({ length: 5 }, () => createStandingOrderFromOrder(container(), orderId)),
        )
        expect(results.filter(Boolean)).toHaveLength(1)
        const rows = await rowsFor(orderId)
        expect(rows).toHaveLength(1)
        expect(rows[0].items).toHaveLength(2)
        expect(rows[0].runs).toHaveLength(1)
        expect(emitted.filter(({ name, data }) => name === "standing_order.started" && data.id === rows[0].id))
          .toHaveLength(1)
      })

      it("saves the Stripe card from the order's payment data", async () => {
        await clear(orderId)
        await setPayment(orderId, "pp_stripe_stripe", {
          id: "pi_test",
          setup_future_usage: "off_session",
          payment_method: { id: "pm_test", type: "card", card: { brand: "visa", last4: "4242" } },
        })
        expect(await createStandingOrderFromOrder(container(), orderId)).toEqual(expect.any(String))
        const [row] = await rowsFor(orderId)
        expect(row).toMatchObject({
          provider_id: "pp_stripe_stripe",
          payment_method_id: "pm_test",
          card_brand: "visa",
          card_last4: "4242",
        })
      })

      const answering = (status: number, body: unknown) => {
        const fetch = jest.fn(async () => ({ ok: status < 300, status, text: async () => JSON.stringify(body) }))
        return { fetch, apiKey: "sk_test_fake" }
      }
      const savedById = { id: "pi_test", setup_future_usage: "off_session", payment_method: "pm_test" }

      it("looks up a saved card that is only an id", async () => {
        await clear(orderId)
        await setPayment(orderId, "pp_stripe_stripe", savedById)
        const stripe = answering(200, { id: "pm_test", type: "card", card: { brand: "visa", last4: "4242" } })
        expect(await createStandingOrderFromOrder(container(), orderId, stripe)).toEqual(expect.any(String))
        expect((await rowsFor(orderId))[0]).toMatchObject({
          payment_method_id: "pm_test",
          card_brand: "visa",
          card_last4: "4242",
        })
        expect(stripe.fetch).toHaveBeenCalledTimes(1)
      })

      it("creates nothing when the id is not a card's", async () => {
        await clear(orderId)
        await setPayment(orderId, "pp_stripe_stripe", savedById)
        const stripe = answering(200, { id: "pm_test", type: "us_bank_account" })
        expect(await notStartedBy(orderId, stripe)).toEqual([{ order_id: orderId, reason: "not_a_card" }])
        expect(await rowsFor(orderId)).toHaveLength(0)
      })

      it("creates one without the card's details when Stripe cannot answer", async () => {
        await clear(orderId)
        await setPayment(orderId, "pp_stripe_stripe", savedById)
        expect(await createStandingOrderFromOrder(container(), orderId, answering(500, {}))).toEqual(expect.any(String))
        expect((await rowsFor(orderId))[0]).toMatchObject({
          payment_method_id: "pm_test",
          card_brand: null,
          card_last4: null,
        })
      })

      it("does not call Stripe for the manual provider", async () => {
        await clear(orderId)
        await setPayment(orderId, "pp_system_default", {})
        const stripe = answering(200, {})
        expect(await createStandingOrderFromOrder(container(), orderId, stripe)).toEqual(expect.any(String))
        expect(stripe.fetch).not.toHaveBeenCalled()
      })

      it("creates nothing for a Stripe payment without a saved card", async () => {
        await clear(orderId)
        await setPayment(orderId, "pp_stripe_stripe", { id: "pi_test", payment_method: "pm_test" })
        expect(await notStartedBy(orderId)).toEqual([{ order_id: orderId, reason: "no_saved_card" }])
        expect(await rowsFor(orderId)).toHaveLength(0)
        await setPayment(orderId, "pp_system_default", {})
      })

      it("creates nothing while the switch is off, without the lock, and tells the owner", async () => {
        await clear(orderId)
        const key = `standing-order-create-${orderId}`
        const locks = lockJobs[key]?.length ?? 0
        process.env.STANDING_ORDERS_ENABLED = "false"
        try {
          expect(await notStartedBy(orderId)).toEqual([{ order_id: orderId, reason: "switch_off" }])
        } finally {
          process.env.STANDING_ORDERS_ENABLED = "true"
        }
        expect(lockJobs[key]?.length ?? 0).toBe(locks)
        expect(await rowsFor(orderId)).toHaveLength(0)
      })

      it("does not tell the owner while the switch is off when the order already started one", async () => {
        await clear(orderId)
        expect(await createStandingOrderFromOrder(container(), orderId)).toEqual(expect.any(String))
        process.env.STANDING_ORDERS_ENABLED = "false"
        try {
          expect(await notStartedBy(orderId)).toEqual([])
        } finally {
          process.env.STANDING_ORDERS_ENABLED = "true"
        }
      })

      it("tells the owner nothing when the order already started one", async () => {
        expect(await rowsFor(orderId)).toHaveLength(1)
        expect(await notStartedBy(orderId)).toEqual([])
      })

      it("creates nothing for a company that is no longer approved", async () => {
        await clear(orderId)
        const companies = container().resolve(COMPANY_MODULE) as any
        await companies.updateCompanies({ id: buyer.companyId, status: "pending" })
        try {
          expect(await notStartedBy(orderId)).toEqual([{ order_id: orderId, reason: "company_not_approved" }])
        } finally {
          await companies.updateCompanies({ id: buyer.companyId, status: "approved" })
        }
        expect(await rowsFor(orderId)).toHaveLength(0)
      })

      it("creates nothing for an order that does not exist", async () => {
        expect(await createStandingOrderFromOrder(container(), "order_missing")).toBeNull()
      })

      describe("estimateRun", () => {
        let standingOrderId: string

        const sourceTotal = async () =>
          Number((await query().graph({ entity: "cart", fields: ["id", "total"], filters: { id: cartId } })).data[0].total)

        // The runner restores the database before each test, so start each one
        // from a standing order made fresh from the order.
        beforeEach(async () => {
          await clear(orderId)
          standingOrderId = (await createStandingOrderFromOrder(container(), orderId)) as string
        })

        it("equals the source cart's total for the same items and leaves no cart behind", async () => {
          const before = await cartCount()
          const estimate = await estimateRun(container(), standingOrderId)
          expect(estimate.problem).toBeNull()
          expect(estimate.lines).toEqual(
            expect.arrayContaining([
              { variant_id: variantA, quantity: 5, unit: 73.17 },
              { variant_id: variantB, quantity: 10, unit: 36 },
            ]),
          )
          expect(estimate.lines).toHaveLength(2)
          expect(estimate.total).toBe(await sourceTotal())
          expect(estimate.total).toBe(5 * 73.17 + 10 * 36)
          expect(await cartCount()).toBe(before)
        })

        it("prices overrides with the ladder, and a held price only at the same quantity or more", async () => {
          const [item] = (await service().retrieveStandingOrder(standingOrderId, { relations: ["items"] })).items
            .filter(({ variant_id }) => variant_id === variantB)
          // Held below the ladder: applies at 10 or more, not at 9.
          await service().updateStandingOrderItems({ id: item.id, held_amount: 30, held_until: "2999-01-01" })

          const same = await estimateRun(container(), standingOrderId, [{ variant_id: variantB, quantity: 10 }])
          expect(same.lines).toEqual([{ variant_id: variantB, quantity: 10, unit: 30 }])
          expect(same.total).toBe(300)

          const more = await estimateRun(container(), standingOrderId, [{ variant_id: variantB, quantity: 12 }])
          expect(more.lines[0].unit).toBe(30)

          const fewer = await estimateRun(container(), standingOrderId, [{ variant_id: variantB, quantity: 9 }])
          expect(fewer.lines).toEqual([{ variant_id: variantB, quantity: 9, unit: 40 }])
          expect(fewer.total).toBe(360)

          const added = await estimateRun(container(), standingOrderId, [
            { variant_id: variantB, quantity: 4 },
            { variant_id: variantB, quantity: 6 },
          ])
          expect(added.lines).toEqual([{ variant_id: variantB, quantity: 10, unit: 30 }])

          // A variant that was not on the order has no held price.
          const other = await estimateRun(container(), standingOrderId, [{ variant_id: variantA, quantity: 1 }])
          expect(other.lines).toEqual([{ variant_id: variantA, quantity: 1, unit: 73.17 }])
        })

        it("keeps a held price through shipping, which a one-off cart would not", async () => {
          const [item] = (await service().retrieveStandingOrder(standingOrderId, { relations: ["items"] })).items
            .filter(({ variant_id }) => variant_id === variantA)
          await service().updateStandingOrderItems({ id: item.id, held_amount: 50, held_until: "2999-01-01" })
          const estimate = await estimateRun(container(), standingOrderId, [{ variant_id: variantA, quantity: 5 }])
          expect(estimate.problem).toBeNull()
          expect(estimate.total).toBe(250)
        })

        it.each([
          ["an unpublished variant", () => unpublished, "not for sale"],
          ["a retail variant", () => retailOnly, "not for sale"],
          ["a sample variant", () => sampleB, "not for sale"],
          ["a variant without a wholesale price", () => unpriced, "no wholesale price"],
          ["a variant with too little stock", () => noStock, "not enough stock"],
        ])("reports %s as the problem, with no cart left behind", async (_name, variant, text) => {
          const before = await cartCount()
          const estimate = await estimateRun(container(), standingOrderId, [
            { variant_id: variantA, quantity: 1 },
            { variant_id: variant(), quantity: 1 },
          ])
          expect(estimate.problem?.toLowerCase()).toContain(text)
          expect(await cartCount()).toBe(before)
        })

        it("reports an empty list of items", async () => {
          expect((await estimateRun(container(), standingOrderId, [])).problem).toMatch(/no items/i)
        })

        it("reports a shipping price above zero", async () => {
          const option = (
            await api.get(`/admin/shipping-options/${w.wholesale.shippingOptionId}?fields=*prices`, adminHeaders)
          ).data.shipping_option
          const setShipping = (amount: number) =>
            api.post(
              `/admin/shipping-options/${option.id}`,
              { prices: option.prices.map(({ id }) => ({ id, amount, currency_code: "usd" })) },
              adminHeaders,
            )
          await setShipping(7)
          try {
            const before = await cartCount()
            const estimate = await estimateRun(container(), standingOrderId, [{ variant_id: variantA, quantity: 1 }])
            expect(estimate.problem).toMatch(/shipping/i)
            expect(estimate.total).toBeGreaterThan(73.17)
            expect(await cartCount()).toBe(before)
          } finally {
            await setShipping(0)
          }
        })

        it("removes its cart when a step throws", async () => {
          await service().updateStandingOrders({
            id: standingOrderId,
            shipping_address: { ...created.shipping_address, country_code: "ca" },
          })
          const before = await cartCount()
          await expect(estimateRun(container(), standingOrderId)).rejects.toThrow(/No shipping option/)
          expect(await cartCount()).toBe(before)
        })
      })
    })

    describe("a choice that does not count", () => {
      const buy = async (lines: { variant_id: string; quantity: number }[], metadata?: Record<string, unknown>) => {
        const { order } = await placeOrder(lines, metadata)
        await settled(order.id)
        return order.id as string
      }

      it.each([
        ["a wrong consent version", { standing_order: { ...CHOICE, consent_version: "2025-01-01" } }],
        ["a cadence that is not offered", { standing_order: { ...CHOICE, weeks: 3 } }],
        ["a ship day that is not offered", { standing_order: { ...CHOICE, day: 5 } }],
        ["no choice", {}],
      ])("creates nothing for %s", async (_name, metadata) => {
        const id = await buy([{ variant_id: variantA, quantity: 1 }], metadata)
        expect(await rowsFor(id)).toHaveLength(0)
        expect(await createStandingOrderFromOrder(container(), id)).toBeNull()
        expect(await rowsFor(id)).toHaveLength(0)
        // Nothing was asked for, so the owner is not told.
        expect(notStarted(id)).toEqual([])
      })

      it("creates nothing for an order of only a sample", async () => {
        const id = await buy([{ variant_id: sampleB, quantity: 1 }])
        expect(notStarted(id)).toEqual([{ order_id: id, reason: "nothing_repeatable" }])
        expect(await notStartedBy(id)).toEqual([{ order_id: id, reason: "nothing_repeatable" }])
        expect(await rowsFor(id)).toHaveLength(0)
      })
    })
  },
})
