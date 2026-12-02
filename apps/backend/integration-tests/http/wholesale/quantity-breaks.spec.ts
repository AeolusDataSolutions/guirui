import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

const LADDER = [
  { min_quantity: 1, max_quantity: 4, amount: 60 },
  { min_quantity: 5, max_quantity: 9, amount: 57 },
  { min_quantity: 10, max_quantity: null, amount: 54 },
]

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let approved: Awaited<ReturnType<typeof createApplicant>>
    let pending: Awaited<ReturnType<typeof createApplicant>>

    const breaksUrl = (variantId = w.wholesale.variantId) =>
      `/store/wholesale/price-breaks?region_id=${w.regionId}&variant_id=${variantId}`
    const get = (url: string, headers) =>
      api.get(url, headers).catch((error) => error.response)
    const unitPrice = (cart) => cart.items[0].unit_price

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })

      const { price_list } = (
        await api.get(
          `/admin/price-lists/${w.wholesale.priceListId}?fields=*prices`,
          adminHeaders,
        )
      ).data
      await api.post(
        `/admin/price-lists/${w.wholesale.priceListId}/prices/batch`,
        {
          delete: price_list.prices.map(({ id }) => id),
          create: LADDER.map(({ max_quantity, ...price }) => ({
            ...price,
            ...(max_quantity ? { max_quantity } : {}),
            variant_id: w.wholesale.variantId,
            currency_code: "usd",
          })),
        },
        adminHeaders,
      )

      approved = await createApplicant({ api, world: w, email: "ladder@example.com" })
      await api.post(`/admin/companies/${approved.companyId}/approve`, {}, adminHeaders)
      pending = await createApplicant({ api, world: w, email: "ladder-pending@example.com" })
    })

    it("shows an approved buyer the ladder and charges it in the cart", async () => {
      const res = await api.get(breaksUrl(), approved.headers)
      expect(res.data.price_breaks).toEqual({ [w.wholesale.variantId]: LADDER })

      const listed = await api.get(
        `/store/products?region_id=${w.regionId}&fields=*variants.calculated_price`,
        approved.headers,
      )
      expect(listed.data.products[0].variants[0].calculated_price).toMatchObject({
        calculated_amount: 60,
        original_amount: 100,
      })

      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: approved.headers,
        email: approved.email,
      })
      const add = async (quantity: number) =>
        (
          await api.post(
            `/store/carts/${cart.id}/line-items`,
            { variant_id: w.wholesale.variantId, quantity },
            approved.headers,
          )
        ).data.cart
      const setQuantity = async (itemId: string, quantity: number) =>
        (
          await api.post(
            `/store/carts/${cart.id}/line-items/${itemId}`,
            { quantity },
            approved.headers,
          )
        ).data.cart

      let current = await add(4)
      const itemId = current.items[0].id
      expect(unitPrice(current)).toBe(60)

      current = await add(1)
      expect(current.items[0].quantity).toBe(5)
      expect(unitPrice(current)).toBe(57)

      expect(unitPrice(await setQuantity(itemId, 10))).toBe(54)
      expect(unitPrice(await setQuantity(itemId, 200))).toBe(54)
      expect(unitPrice(await setQuantity(itemId, 1))).toBe(60)
    })

    it("charges the ladder when items are added in bulk", async () => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: approved.headers,
        email: approved.email,
      })
      await api.post(
        `/store/carts/${cart.id}/line-items/bulk`,
        { line_items: [{ variant_id: w.wholesale.variantId, quantity: 12 }] },
        approved.headers,
      )
      const { data } = await api.get(`/store/carts/${cart.id}`, approved.headers)
      expect(unitPrice(data.cart)).toBe(54)
    })

    it("shows the ladder to nobody else", async () => {
      expect((await get(breaksUrl(), w.wholesale.headers)).status).toBe(401)
      expect((await get(breaksUrl(), pending.headers)).status).toBe(403)

      const throughRetail = await get(breaksUrl(), {
        headers: { ...approved.headers.headers, ...w.retail.headers.headers },
      })
      expect(throughRetail.status).toBe(403)

      const retailVariant = await api.get(breaksUrl(w.retail.variantId), approved.headers)
      expect(retailVariant.data.price_breaks).toEqual({})
    })

    it("rejects a request without a region or variant", async () => {
      expect((await get("/store/wholesale/price-breaks", approved.headers)).status).toBe(400)
      expect(
        (
          await get(
            `/store/wholesale/price-breaks?region_id=reg_unknown&variant_id=${w.wholesale.variantId}`,
            approved.headers,
          )
        ).status,
      ).toBe(404)
    })
  },
})
