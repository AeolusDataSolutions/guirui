import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import releaseWholesaleSampleBox from "../../../src/migration-scripts/release-2026-12-05-wholesale-sample-box"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import { applyShippingPolicy, useLiveShippingPrices } from "../../utils/wholesale-shipping"
import {
  buildWholesaleWorld,
  createCart,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(180 * 1000)

type Who = { email: string; headers: any; companyId?: string }
type Option = { id: string; name: string; amount: number }

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let buyer: Awaited<ReturnType<typeof createApplicant>>
    let boxId: string

    const cartOf = async (who: Who, items: [string, number][]) => {
      const cart = await createCart({ api, regionId: w.regionId, headers: who.headers, email: who.email })
      for (const [variant_id, quantity] of items) {
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id, quantity }, who.headers)
      }
      return cart.id as string
    }
    const optionsOf = async (cartId: string, who: Who = buyer): Promise<Option[]> =>
      (await api.get(`/store/shipping-options?cart_id=${cartId}`, who.headers)).data.shipping_options
    const cheapest = async (cartId: string, who: Who = buyer) =>
      (await optionsOf(cartId, who)).sort((a, b) => a.amount - b.amount)[0]
    /** What the buyer pays when choosing the cheapest option of the cart. */
    const shippingOf = async (cartId: string, who: Who = buyer) => {
      const option = await cheapest(cartId, who)
      const { data } = await api.post(
        `/store/carts/${cartId}/shipping-methods`,
        { option_id: option.id },
        who.headers,
      )
      expect(data.cart.shipping_total).toBe(option.amount)
      return data.cart.shipping_total as number
    }
    const place = async (cartId: string, who: Who = buyer) => {
      await prepareCartForCompletion({
        api,
        headers: who.headers,
        cartId,
        shippingOptionId: (await cheapest(cartId, who)).id,
      })
      const { data } = await api.post(`/store/carts/${cartId}/complete`, {}, who.headers)
      expect(data.type).toBe("order")
      return data.order
    }
    const approved = async (email: string) => {
      const applicant = await createApplicant({ api, world: w, email })
      await api.post(`/admin/companies/${applicant.companyId}/approve`, {}, adminHeaders)
      return applicant
    }
    const unit = () => w.wholesale.variantId

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      await releaseWholesaleSampleBox({ container })
      const {
        data: [box],
      } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "product",
        fields: ["id", "variants.id"],
        filters: { handle: "free-sample-box" },
      })
      boxId = box.variants![0]!.id

      // The live standard option after release 2026-12-05, then the new policy.
      await useLiveShippingPrices({
        api,
        adminHeaders,
        container,
        shippingOptionId: w.wholesale.shippingOptionId,
        afterFreeShippingRelease: true,
      })
      await applyShippingPolicy(container)
      await applyShippingPolicy(container)

      buyer = await approved("ships@example.com")
    })

    it("replaced standard-option prices with regional carrier options and the free option, once", async () => {
      const options = (
        await api.get(
          "/admin/shipping-options?fields=*prices,*prices.price_rules,*rules,*type",
          adminHeaders,
        )
      ).data.shipping_options
      expect(options.map(({ type }) => type.code).sort()).toEqual([
        "flat",
        "free",
        "wholesale-ca-standard",
        "wholesale-us-standard",
      ])

      const standard = options.find(({ id }) => id === w.wholesale.shippingOptionId)
      expect(standard.prices).toHaveLength(4)
      expect(standard.rules.map(({ attribute, operator }) => [attribute, operator])).toEqual([
        ["wholesale_shipping_kind", "nin"],
      ])

      const usCarrier = options.find(({ type }) => type.code === "wholesale-us-standard")
      expect(usCarrier.name).toBe("Standard Ground Shipping")
      const usTiers = usCarrier.prices
        .filter(({ price_rules }) => price_rules.some(({ attribute }) => attribute === "sales_channel_id"))
        .map(({ currency_code, amount, price_rules }) => [
          currency_code,
          Number(amount),
          price_rules.filter(({ attribute }) => attribute === "item_total").map(({ operator, value }) => `${operator} ${value}`).sort(),
        ])
        .sort()
      expect(usTiers).toEqual([
        ["usd", 0, ["gte 250"]],
        ["usd", 13.65, ["gt 0", "lt 250"]],
        ["usd", 13.65, ["lte 0"]],
      ])

      const caCarrier = options.find(({ type }) => type.code === "wholesale-ca-standard")
      expect(caCarrier.name).toBe("Standard Ground Shipping")
      const caTiers = caCarrier.prices
        .filter(({ price_rules }) => price_rules.some(({ attribute }) => attribute === "sales_channel_id"))
        .map(({ currency_code, amount, price_rules }) => [
          currency_code,
          Number(amount),
          price_rules.filter(({ attribute }) => attribute === "item_total").map(({ operator, value }) => `${operator} ${value}`).sort(),
        ])
        .sort()
      expect(caTiers).toEqual([
        ["cad", 0, ["gte 350"]],
        ["cad", 15.95, ["gt 0", "lt 350"]],
        ["cad", 15.95, ["lte 0"]],
      ])

      const free = options.find(({ type }) => type.code === "free")
      expect(free.prices.map(({ currency_code, amount }) => [currency_code, Number(amount)]).sort()).toEqual([
        ["cad", 0],
        ["usd", 0],
      ])
    })

    it("drops the free shipping promise from the sample box that already exists", async () => {
      const container = getContainer()
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const read = async () =>
        (await query.graph({ entity: "product", fields: ["id", "description"], filters: { handle: "free-sample-box" } }))
          .data[0]
      const box = await read()
      expect(box.description).toContain("One free box per business.")
      expect(box.description).not.toContain("you pay shipping")
      for (const replacement of [", with free shipping.", "; you pay shipping."]) {
        const legacy = box.description!.replace(
          "One free box per business.",
          `One free box per business${replacement}`,
        )
        await api.post(`/admin/products/${box.id}`, { description: legacy }, adminHeaders)
        await applyShippingPolicy(container)
        expect((await read()).description).toBe(box.description)
      }
      await api.post(`/admin/products/${box.id}`, { description: "Edited by hand." }, adminHeaders)
      await applyShippingPolicy(container)
      expect((await read()).description).toBe("Edited by hand.")
    })

    const names = async (cartId: string, who: Who = buyer) =>
      (await optionsOf(cartId, who)).map(({ name, amount }) => [name, amount])
    /** A paid order, which ends the business's free first order. */
    const firstPaidOrder = async (who: Who = buyer) => place(await cartOf(who, [[unit(), 1]]), who)

    it("charges US$13.65 via Standard Ground Shipping for a cart with only the sample box, even for a first order", async () => {
      const cartId = await cartOf(buyer, [[boxId, 1]])
      expect(await names(cartId)).toEqual([["Standard Ground Shipping", 13.65]])
      expect(await shippingOf(cartId)).toBe(13.65)
      expect(Number((await place(cartId)).shipping_total)).toBe(13.65)
    })

    it("ships a first paid order free, though a sample order came before it", async () => {
      await place(await cartOf(buyer, [[boxId, 1]]))
      const cartId = await cartOf(buyer, [[unit(), 1]])
      expect(await names(cartId)).toEqual([["Free Shipping", 0]])
      expect(await shippingOf(cartId)).toBe(0)
      expect(Number((await place(cartId)).shipping_total)).toBe(0)
    })

    it("ships a first order free whatever its total", async () => {
      const cartId = await cartOf(buyer, [[unit(), 1]])
      expect(await shippingOf(cartId)).toBe(0)
      const big = await cartOf(buyer, [[unit(), 4]])
      expect(await names(big)).toEqual([["Free Shipping", 0]])
    })

    it("charges US$13.65 for a second order below US$250, and US$13.65 for a sample cart", async () => {
      await firstPaidOrder()
      for (const quantity of [1, 3]) {
        const cartId = await cartOf(buyer, [[unit(), quantity]])
        expect(await names(cartId)).toEqual([["Standard Ground Shipping", 13.65]])
        expect(await shippingOf(cartId)).toBe(13.65)
      }
      expect(await shippingOf(await cartOf(buyer, [[boxId, 1]]))).toBe(13.65)
    })

    it("ships a second order free from US$250", async () => {
      await firstPaidOrder()
      const cartId = await cartOf(buyer, [[unit(), 4]])
      expect(await names(cartId)).toEqual([["Standard Ground Shipping", 0]])
      expect(await shippingOf(cartId)).toBe(0)
    })

    it("reprices the shipping method when the cart changes", async () => {
      await firstPaidOrder()
      const cartId = await cartOf(buyer, [[unit(), 1]])
      expect(await shippingOf(cartId)).toBe(13.65)
      const cart = (await api.get(`/store/carts/${cartId}`, buyer.headers)).data.cart
      const lineUrl = `/store/carts/${cartId}/line-items/${cart.items[0].id}`
      expect((await api.post(lineUrl, { quantity: 4 }, buyer.headers)).data.cart.shipping_total).toBe(0)
      expect((await api.post(lineUrl, { quantity: 1 }, buyer.headers)).data.cart.shipping_total).toBe(13.65)
    })

    it("gives another company its own first free order", async () => {
      await firstPaidOrder()
      const other = await approved("second-company@example.com")
      expect(await shippingOf(await cartOf(other, [[unit(), 1]]), other)).toBe(0)
      expect(await shippingOf(await cartOf(buyer, [[unit(), 1]]))).toBe(13.65)
    })

    it("does not count a canceled order as a first order placed", async () => {
      const order = await firstPaidOrder()
      expect(await shippingOf(await cartOf(buyer, [[unit(), 1]]))).toBe(13.65)
      await api.post(`/admin/orders/${order.id}/cancel`, {}, adminHeaders)
      expect(await shippingOf(await cartOf(buyer, [[unit(), 1]]))).toBe(0)
    })

    it("leaves retail shipping at US$5, free from US$60", async () => {
      const retail: Who = { email: buyer.email, headers: w.retail.headers }
      expect(await shippingOf(await cartOf(retail, []), retail)).toBe(5)
      // The retail product costs 100.
      expect(await shippingOf(await cartOf(retail, [[w.retail.variantId, 1]]), retail)).toBe(0)
      const options = await optionsOf(await cartOf(retail, []), retail)
      expect(options.map(({ name }) => name)).toEqual(["Flat rate"])
    })
  },
})
