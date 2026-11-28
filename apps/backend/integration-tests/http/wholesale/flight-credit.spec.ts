import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant, type Applicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  type WholesaleWorld,
} from "../../utils/wholesale-world"
import { buildFlightCreditPromotion } from "../../../src/utils/flight-credit"

jest.setTimeout(120 * 1000)

// Auth budget: one approved buyer, two requests.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let buyer: Applicant

    const codeFor = (currency: string) => `FLIGHT-ABCD${currency.toUpperCase()}`

    const createPromotion = (currency: string) =>
      createPromotionsWorkflow(getContainer()).run({
        input: {
          promotionsData: [
            buildFlightCreditPromotion(
              { id: "order_flight_1", email: "x@example.com", currency_code: currency },
              38,
              codeFor(currency),
            ),
          ],
        },
      })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      buyer = await createApplicant({
        api,
        world: w,
        email: "flight-buyer@example.com",
      })
      await api.post(
        `/admin/companies/${buyer.companyId}/approve`,
        {},
        adminHeaders,
      )
      await createPromotion("usd")
      await createPromotion("cad")
    })

    const cartWithItem = async () => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: buyer.headers,
        email: buyer.email,
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.wholesale.variantId, quantity: 1 },
        buyer.headers,
      )
      return cart.id as string
    }

    it("applies a Flight credit code to an approved buyer's wholesale cart", async () => {
      const cartId = await cartWithItem()
      const res = await api.post(
        `/store/carts/${cartId}`,
        { promo_codes: [codeFor("usd")] },
        buyer.headers,
      )
      const cart = (
        await api.get(
          `/store/carts/${cartId}?fields=+discount_total,+promotions.code`,
          buyer.headers,
        )
      ).data.cart
      expect(res.status).toBe(200)
      expect(Number(cart.discount_total)).toBeGreaterThan(0)
      expect(cart.promotions.map((p) => p.code)).toContain(codeFor("usd"))
    })

    it("does not apply a CAD code to a USD cart, the same as retail", async () => {
      const cartId = await cartWithItem()
      await api.post(
        `/store/carts/${cartId}`,
        { promo_codes: [codeFor("cad")] },
        buyer.headers,
      )
      const cart = (
        await api.get(
          `/store/carts/${cartId}?fields=+discount_total,+promotions.code`,
          buyer.headers,
        )
      ).data.cart
      expect(Number(cart.discount_total)).toBe(0)
      expect(cart.promotions ?? []).toHaveLength(0)
    })
  },
})
