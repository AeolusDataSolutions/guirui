import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ORDER_CODE_MODULE } from "../../src/modules/order-code"
import { backfillOrderCodes } from "../../src/scripts/order-codes"
import { ensureOrderCode } from "../../src/workflows/order-code/ensure-order-code"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { buildWholesaleWorld, placeOrderThrough } from "../utils/wholesale-world"

jest.setTimeout(240_000)

const CODE = /^GR-[0-9A-HJKMNP-TV-Z]{6}$/

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: Awaited<ReturnType<typeof buildWholesaleWorld>>
    let counter = 0

    const place = () =>
      placeOrderThrough({
        api,
        regionId: world.regionId,
        headers: world.retail.headers,
        email: `code-${Date.now()}-${++counter}@example.com`,
        variantId: world.retail.variantId,
        shippingOptionId: world.wholesale.shippingOptionId,
      })

    const codeRows = () => getContainer().resolve<any>(ORDER_CODE_MODULE)

    const storeCode = async (orderId: string) =>
      (await api.get(`/store/orders/${orderId}?fields=+order_code.code`, world.retail.headers)).data.order
        .order_code?.code as string | undefined

    beforeAll(async () => {
      await createAdminUser(adminHeaders, getContainer())
      world = await buildWholesaleWorld({ api, adminHeaders, container: getContainer() })
    })

    it("gives an order placed through checkout a code that the store order route returns", async () => {
      const order = await place()
      const code = await storeCode(order.id)
      expect(code).toMatch(CODE)
      expect(await storeCode(order.id)).toBe(code)
      expect(await codeRows().listOrderCodes({ order_id: order.id })).toHaveLength(1)
    })

    it("does not create codes for unknown order ids", async () => {
      await api.get("/store/orders/order_doesnotexist?fields=+order_code.code", {
        ...world.retail.headers,
        validateStatus: () => true,
      })
      expect(await codeRows().listOrderCodes({ order_id: "order_doesnotexist" })).toHaveLength(0)
    })

    it("lets staff find an order by the code a customer quotes", async () => {
      const order = await place()
      const code = (await storeCode(order.id))!

      const res = await api.get(`/admin/order-codes/${code.toLowerCase().replace("gr-", "")}`, adminHeaders)
      expect(res.data).toEqual({ order_code: code, order_id: order.id, display_id: order.display_id })

      const byOrder = await api.get(`/admin/order-codes/by-order/${order.id}`, adminHeaders)
      expect(byOrder.data).toEqual({ order_code: code })

      const missing = await api.get("/admin/order-codes/GR-ZZZZZZ", { ...adminHeaders, validateStatus: () => true })
      expect(missing.status).toBe(404)
      const junk = await api.get("/admin/order-codes/9", { ...adminHeaders, validateStatus: () => true })
      expect(junk.status).toBe(400)
    })

    it("returns the same linked code however often and however concurrently it is asked", async () => {
      const order = await place()
      const code = await storeCode(order.id)
      const again = await Promise.all([1, 2, 3, 4].map(() => ensureOrderCode(getContainer(), order.id)))
      expect(again.map((result) => result.code)).toEqual([code, code, code, code])

      const fresh = await Promise.all([1, 2, 3, 4].map(() => ensureOrderCode(getContainer(), "order_race")))
      expect(new Set(fresh.map((result) => result.id)).size).toBe(1)
      expect(await codeRows().listOrderCodes({ order_id: "order_race" })).toHaveLength(1)
    })

    it("shows a code that was saved but not linked yet", async () => {
      const order = await place()
      const code = await storeCode(order.id)
      const [row] = await codeRows().listOrderCodes({ order_id: order.id })
      await getContainer().resolve<any>("link").dismiss({
        order: { order_id: order.id },
        [ORDER_CODE_MODULE]: { order_code_id: row.id },
      })
      expect(await storeCode(order.id)).toBe(code)
    })

    it("backfills orders without a code, keeps existing codes and is safe to rerun", async () => {
      const kept = await place()
      const lacking = await place()
      const keptCode = (await storeCode(kept.id))!
      const [row] = await codeRows().listOrderCodes({ order_id: lacking.id })
      await getContainer().resolve<any>("link").dismiss({
        order: { order_id: lacking.id },
        [ORDER_CODE_MODULE]: { order_code_id: row.id },
      })
      await codeRows().deleteOrderCodes(row.id)

      const assigned = await backfillOrderCodes(getContainer())
      expect(assigned).toContain(lacking.id)
      expect(assigned).not.toContain(kept.id)
      expect(await storeCode(lacking.id)).toMatch(CODE)
      expect(await storeCode(kept.id)).toBe(keptCode)

      expect(await backfillOrderCodes(getContainer())).toEqual([])
    })
  },
})
