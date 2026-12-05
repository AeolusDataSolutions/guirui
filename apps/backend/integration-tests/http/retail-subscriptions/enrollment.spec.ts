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
      await (container.resolve("planOffer") as any).createPlanOffers({ name: "pilot", scope: "variant", product_id: productId, variant_id: world.retail.variantId, is_enabled: true, allowed_frequencies: [{ interval: "week", value: 4 }] })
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
