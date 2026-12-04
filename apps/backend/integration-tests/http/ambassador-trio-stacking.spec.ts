import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import releaseTrioNoAmbassadorStacking from "../../src/migration-scripts/release-2026-12-10-trio-no-ambassador-stacking"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { buildWholesaleWorld, createCart, type WholesaleWorld } from "../utils/wholesale-world"

jest.setTimeout(180 * 1000)

const AMBASSADOR = "AMB15STACK"
const PLAIN = "TEN10STACK"
const FIELDS = "+email,+promotions.code,+items.adjustments.code,+items.adjustments.amount"

// TRIO (automatic buy two, third half price) must not apply while an
// ambassador code is on the cart, and must come back when it is removed.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const newCart = async (email?: string) => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: email as string,
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.retail.variantId, quantity: 3 },
        w.retail.headers,
      )
      return cart.id as string
    }

    const post = async (cartId: string, body: object) =>
      (await api.post(`/store/carts/${cartId}?fields=${FIELDS}`, body, w.retail.headers)).data.cart

    const getCart = async (cartId: string) =>
      (await api.get(`/store/carts/${cartId}?fields=${FIELDS}`, w.retail.headers)).data.cart

    const adjustmentCodes = (cart: any): string[] =>
      cart.items.flatMap((item: any) => (item.adjustments ?? []).map((a: any) => a.code)).sort()

    const createOrderPromotion = (body: object) =>
      api.post(
        "/admin/promotions",
        {
          type: "standard",
          status: "active",
          is_automatic: false,
          application_method: {
            type: "percentage",
            target_type: "order",
            allocation: "across",
            value: 15,
            currency_code: "usd",
          },
          ...body,
        },
        adminHeaders,
      )

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })

      const campaign = (
        await api.post(
          "/admin/campaigns",
          {
            name: "Ambassador pilot",
            campaign_identifier: "ambassador-pilot",
            budget: { type: "use_by_attribute", attribute: "customer_email", limit: 1 },
          },
          adminHeaders,
        )
      ).data.campaign
      await createOrderPromotion({ code: AMBASSADOR, campaign_id: campaign.id })
      await createOrderPromotion({
        code: PLAIN,
        application_method: {
          type: "percentage",
          target_type: "order",
          allocation: "across",
          value: 10,
          currency_code: "usd",
        },
      })

      // TRIO as the catalog migrations left it: no ambassador rule yet.
      const rule = { attribute: "items.variant_id", operator: "in" as const, values: [w.retail.variantId] }
      await createPromotionsWorkflow(container).run({
        input: {
          promotionsData: [
            {
              code: "TRIO",
              type: "buyget",
              status: "active",
              is_automatic: true,
              application_method: {
                type: "percentage",
                target_type: "items",
                allocation: "each",
                value: 50,
                max_quantity: 1,
                buy_rules_min_quantity: 2,
                apply_to_quantity: 1,
                buy_rules: [rule],
                target_rules: [rule],
              },
            },
          ],
        },
      })
    })

    it("applies TRIO to a cart before the rule exists", async () => {
      const cartId = await newCart()
      expect(adjustmentCodes(await getCart(cartId))).toEqual(["TRIO"])
    })

    it("adds the ambassador rule to TRIO once, however often the release runs", async () => {
      const container = getContainer()
      const ambassadorRules = async () => {
        const [trio] = await container
          .resolve(Modules.PROMOTION)
          .listPromotions({ code: "TRIO" }, { relations: ["rules.values"] })
        return (trio.rules ?? []).filter((rule) => rule.attribute === "ambassador_code")
      }

      expect(await ambassadorRules()).toHaveLength(0)
      await releaseTrioNoAmbassadorStacking({ container })
      await releaseTrioNoAmbassadorStacking({ container })
      const rules = await ambassadorRules()
      expect(rules).toHaveLength(1)
      expect(rules[0].operator).toBe("ne")
      expect(rules[0].values.map((v) => v.value)).toEqual(["true"])
    })

    // The runner restores the database before every test, so the release
    // runs again for each test that expects the rule.
    describe("once the release has run", () => {
      beforeEach(async () => {
        await releaseTrioNoAmbassadorStacking({ container: getContainer() })
      })

      it("still applies TRIO to a normal cart", async () => {
        const cartId = await newCart()
        expect(adjustmentCodes(await getCart(cartId))).toEqual(["TRIO"])
      })

      it("drops TRIO while an ambassador code is on and restores it when the code is removed", async () => {
        const cartId = await newCart("friend-stack@example.com")
        expect(adjustmentCodes(await getCart(cartId))).toEqual(["TRIO"])

        const withCode = await post(cartId, { promo_codes: [AMBASSADOR] })
        expect(withCode.promotions.map((p: any) => p.code)).toEqual([AMBASSADOR])
        expect(adjustmentCodes(withCode)).toEqual([AMBASSADOR])

        // A refresh after add to cart keeps TRIO off.
        await api.post(
          `/store/carts/${cartId}/line-items`,
          { variant_id: w.retail.variantId, quantity: 1 },
          w.retail.headers,
        )
        expect(new Set(adjustmentCodes(await getCart(cartId)))).toEqual(new Set([AMBASSADOR]))

        const removed = (
          await api.delete(
            `/store/carts/${cartId}/promotions?fields=${FIELDS}`,
            { ...w.retail.headers, data: { promo_codes: [AMBASSADOR] } },
          )
        ).data.cart
        expect(adjustmentCodes(removed)).toEqual(["TRIO"])
      })

      it("keeps TRIO next to a code that is not an ambassador code", async () => {
        const cartId = await newCart("plain-stack@example.com")
        const cart = await post(cartId, { promo_codes: [PLAIN] })
        const codes = new Set(adjustmentCodes(cart))
        expect(codes).toEqual(new Set(["TRIO", PLAIN]))
      })
    })
  },
})
