import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { buildWholesaleWorld, createCart, registerBuyer } from "../../utils/wholesale-world"

jest.setTimeout(240000)
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: Awaited<ReturnType<typeof buildWholesaleWorld>>
    let owner: { customerId: string; token: string }
    let foreign: { customerId: string; token: string }
    let productId: string
    const headers = (token: string) => ({ headers: { ...world.retail.headers.headers, Authorization: `Bearer ${token}` } })
    const post = (url: string, body: object, token: string) => api.post(url, body, headers(token)).catch((error) => error.response)
    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      world = await buildWholesaleWorld({ api, adminHeaders, container })
      owner = await registerBuyer({ api, headers: world.retail.headers, email: "refill-owner@example.com" })
      foreign = await registerBuyer({ api, headers: world.retail.headers, email: "refill-other@example.com" })
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({ entity: "product_variant", fields: ["id", "product_id"], filters: { id: world.retail.variantId } })
      productId = data[0].product_id!
      await container.resolve(Modules.PRODUCT).updateProductVariants(world.retail.variantId, { sku: "GR-CM-R30" })
      await (container.resolve("planOffer") as any).createPlanOffers({ name: "pilot", scope: "variant", product_id: productId, variant_id: world.retail.variantId, is_enabled: true, allowed_frequencies: [{ interval: "week", value: 4 }], discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value: 50 }] })
    })
    beforeEach(() => { process.env.SUBSCRIPTION_ENROLLMENT_ENABLED = "true"; process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES = "us" })
    afterAll(() => { delete process.env.SUBSCRIPTION_ENROLLMENT_ENABLED; delete process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES })
    it("enforces ownership, feature and market gates before payment sessions", async () => {
      const cart = await createCart({ api, regionId: world.regionId, headers: headers(owner.token), email: "refill-owner@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: world.retail.variantId, quantity: 1, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }, headers(owner.token))
      expect((await post(`/store/carts/${cart.id}/sync-subscription-pricing`, {}, foreign.token)).status).toBe(404)
      process.env.SUBSCRIPTION_ENROLLMENT_ENABLED = "false"
      expect((await post(`/store/carts/${cart.id}/sync-subscription-pricing`, {}, owner.token)).status).toBe(400)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, headers(owner.token))).data.payment_collection
      expect((await post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, owner.token)).status).toBe(400)
      process.env.SUBSCRIPTION_ENROLLMENT_ENABLED = "true"
      process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES = "ca"
      expect((await post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, owner.token)).status).toBe(400)
      process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES = "US"
      const submit = await post(`/store/carts/${cart.id}/subscribe`, {}, owner.token)
      const submitWithSlash = await post(`/store/carts/${cart.id}/subscribe/`, {}, owner.token)
      expect(submit.status).toBe(400)
      expect(submitWithSlash.status).toBe(submit.status)
      expect(submitWithSlash.data.message).toBe(submit.data.message)
      expect((await post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, owner.token)).status).toBe(400)
    })
    it("prices a guest cart without a signed-in customer", async () => {
      const cart = await createCart({ api, regionId: world.regionId, headers: world.retail.headers, email: "refill-guest@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: world.retail.variantId, quantity: 1, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }, world.retail.headers)
      const res = await api.post(`/store/carts/${cart.id}/sync-subscription-pricing`, {}, world.retail.headers).catch((error) => error.response)
      expect(res.status).toBe(200)
      expect(res.data).toMatchObject({ has_subscription_items: true, adjustments_changed: true })
    })
    it("refuses a non-Stripe provider on the subscription payment session route", async () => {
      const cart = await createCart({ api, regionId: world.regionId, headers: world.retail.headers, email: "refill-guest-route@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: world.retail.variantId, quantity: 1, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }, world.retail.headers)
      await api.post(`/store/carts/${cart.id}/attach-subscription-customer`, {}, world.retail.headers)
      const url = `/store/carts/${cart.id}/subscription-payment-session`
      const manual = await api.post(url, { provider_id: "pp_system_default" }, world.retail.headers).catch((error) => error.response)
      expect(manual.status).toBe(400)
      const invalidBody = await api.post(url, {}, world.retail.headers).catch((error) => error.response)
      expect(invalidBody.status).toBe(400)
    })
    it("refuses the subscription payment session route for a non-subscription cart and a foreign signed-in caller", async () => {
      const plain = await createCart({ api, regionId: world.regionId, headers: world.retail.headers, email: "plain-guest@example.com" })
      await api.post(`/store/carts/${plain.id}/line-items`, { variant_id: world.retail.variantId, quantity: 1 }, world.retail.headers)
      const res = await api.post(`/store/carts/${plain.id}/subscription-payment-session`, { provider_id: "pp_stripe_stripe" }, world.retail.headers).catch((error) => error.response)
      expect(res.status).toBe(400)
      const owned = await createCart({ api, regionId: world.regionId, headers: headers(owner.token), email: "refill-owner@example.com" })
      const foreignRes = await post(`/store/carts/${owned.id}/subscription-payment-session`, { provider_id: "pp_stripe_stripe" }, foreign.token)
      expect([403, 404]).toContain(foreignRes.status)
    })
    it("quotes the eligible current standard rate for the owned cart", async () => {
      process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "true"
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data: options } = await query.graph({ entity: "shipping_option", fields: ["id", "service_zone_id", "shipping_profile_id", "provider_id"], filters: {} })
      const original = options.find((option) => option.provider_id === "manual_manual")!
      await api.post("/admin/shipping-options", { name: "Standard", service_zone_id: original.service_zone_id, shipping_profile_id: original.shipping_profile_id, provider_id: original.provider_id, price_type: "flat", type: { label: "Standard", description: "Standard", code: "standard" }, prices: [{ currency_code: "usd", amount: 8 }] }, adminHeaders)
      const cart = await createCart({ api, regionId: world.regionId, headers: headers(owner.token), email: "refill-owner@example.com" })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: world.retail.variantId, quantity: 1, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }, headers(owner.token))
      await api.post(`/store/carts/${cart.id}`, { shipping_address: { first_name: "Test", last_name: "Buyer", address_1: "1 Main St", city: "Seattle", country_code: "us", province: "wa", postal_code: "98101" } }, headers(owner.token))
      const path = `/store/carts/${cart.id}/retail-subscription-shipping-quote`
      expect((await api.get(path, headers(foreign.token)).catch((e) => e.response)).status).toBe(404)
      const result = await api.get(path, headers(owner.token))
      expect(result.data).toMatchObject({ amount: 8, currency_code: "usd" })
      expect(result.data.shipping_option_id).toBeTruthy()
      const current = (await api.get(`/store/carts/${cart.id}?fields=*items`, headers(owner.token))).data.cart
      await api.post(`/store/carts/${cart.id}/line-items/${current.items[0].id}`, { quantity: 2 }, headers(owner.token))
      const badQuote = await api.get(path, headers(owner.token)).catch((e) => e.response)
      expect(badQuote.status).toBe(400)
      expect(badQuote.data.message).toContain("quantity 1")
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, headers(owner.token))).data.payment_collection
      const badPayment = await post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: "pp_stripe_stripe" }, owner.token)
      expect(badPayment.status).toBe(400)
      expect(badPayment.data.message).toContain("quantity 1")
      delete process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED
    })
    it("cancels only an owned subscription immediately and permits replay", async () => {
      const service: any = getContainer().resolve("subscription")
      const sub = await service.createSubscriptions({ reference: "SUB-test", status: "active", customer_id: owner.customerId, product_id: productId, variant_id: world.retail.variantId, frequency_interval: "week", frequency_value: 4, started_at: new Date(), next_renewal_at: new Date(Date.now() + 86400000), product_snapshot: {}, shipping_address: {} })
      const cases: any = getContainer().resolve("cancellation")
      const open = await cases.createCancellationCases({ subscription_id: sub.id, status: "requested", reason: "Customer asked" })
      expect((await post(`/store/customers/me/subscriptions/${sub.id}/cancel`, {}, foreign.token)).status).toBe(404)
      const first = await post(`/store/customers/me/subscriptions/${sub.id}/cancel`, {}, owner.token)
      expect(first.status).toBe(200)
      expect(first.data.subscription).toMatchObject({ id: sub.id, status: "cancelled" })
      expect(first.data.subscription.cancel_effective_at).toBeTruthy()
      expect(await cases.retrieveCancellationCase(open.id)).toMatchObject({ status: "canceled", final_outcome: "canceled", finalized_by: owner.customerId })
      const again = await post(`/store/customers/me/subscriptions/${sub.id}/cancel`, {}, owner.token)
      expect(again.status).toBe(200)
      expect(again.data.subscription).toEqual(first.data.subscription)
    })
  },
})
