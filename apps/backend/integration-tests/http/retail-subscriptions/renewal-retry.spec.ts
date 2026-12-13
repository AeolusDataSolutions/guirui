import path from "node:path"
import { createRequire } from "node:module"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { buildWholesaleWorld, createCart, registerBuyer } from "../../utils/wholesale-world"
import { FakeStripe, STRIPE_CUSTOMER, STRIPE_PROVIDER, installFakeStripe } from "../../utils/fake-stripe"

jest.setTimeout(240_000)

const HOUR = 3_600_000
const EMAIL = "renewal-retry@example.com"
const requireFromHere = createRequire(__filename)
const reorderRoot = path.dirname(requireFromHere.resolve("@reorderjs/reorder/package.json"))

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let subscriptionId: string
    let cycleId: string
    let inventoryItemId: string
    let locationId: string
    let fake: FakeStripe

    // The scheduler that runs every five minutes.
    const runScheduler = () => require(path.join(reorderRoot, ".medusa/server/src/jobs/process-renewal-cycles.js")).default(getContainer())
    const renewals = () => getContainer().resolve("renewal") as any
    const cycle = () => renewals().retrieveRenewalCycle(cycleId)
    const renewalOrders = async () => {
      const { data } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order",
        fields: ["id", "status", "metadata"],
        filters: {},
      })
      return (data as any[]).filter((order) => order.metadata?.renewal_cycle_id === cycleId)
    }
    const setStock = (quantity: number) =>
      api.post(`/admin/inventory-items/${inventoryItemId}/location-levels/${locationId}`, { stocked_quantity: quantity }, adminHeaders)

    beforeEach(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      const world = await buildWholesaleWorld({ api, adminHeaders, container })
      const buyer = await registerBuyer({ api, headers: world.retail.headers, email: EMAIL })
      fake = new FakeStripe()
      await installFakeStripe(container, fake, { regionId: world.regionId, customerId: buyer.customerId })
      const headers = { headers: { ...world.retail.headers.headers, Authorization: `Bearer ${buyer.token}` } }
      const query = container.resolve(ContainerRegistrationKeys.QUERY)

      const { data: options } = await query.graph({
        entity: "shipping_option",
        fields: ["id", "service_zone_id", "shipping_profile_id", "provider_id", "service_zone.fulfillment_set.location.id"],
        filters: {},
      })
      const template = options[0] as any
      locationId = template.service_zone.fulfillment_set.location.id
      await api.post("/admin/shipping-options", {
        name: "Standard",
        service_zone_id: template.service_zone_id,
        shipping_profile_id: template.shipping_profile_id,
        provider_id: template.provider_id,
        price_type: "flat",
        type: { label: "Standard", description: "Standard", code: "standard" },
        prices: [{ currency_code: "usd", amount: 8 }],
        rules: [{ attribute: "enabled_in_store", operator: "eq", value: "true" }, { attribute: "is_return", operator: "eq", value: "false" }],
      }, adminHeaders)

      const product = (await api.post("/admin/products", {
        title: "Renewal retry matcha",
        handle: "renewal-retry-matcha",
        status: "published",
        shipping_profile_id: template.shipping_profile_id,
        sales_channels: [{ id: world.retail.channelId }],
        options: [{ title: "size", values: ["refill"] }],
        variants: [{ title: "30g refill", sku: "GR-CM-R30", manage_inventory: true, options: { size: "refill" }, prices: [{ currency_code: "usd", amount: 28 }] }],
      }, adminHeaders)).data.product
      const variantId = product.variants[0].id
      const { data: [variant] } = await query.graph({ entity: "product_variant", fields: ["inventory_items.inventory_item_id"], filters: { id: variantId } })
      inventoryItemId = (variant as any).inventory_items[0].inventory_item_id
      await api.post(`/admin/inventory-items/${inventoryItemId}/location-levels`, { location_id: locationId, stocked_quantity: 5 }, adminHeaders)

      const cart = await createCart({ api, regionId: world.regionId, headers, email: EMAIL })
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, headers)
      const { data: [savedCart] } = await query.graph({ entity: "cart", fields: ["shipping_address.*"], filters: { id: cart.id } })

      const due = new Date(Date.now() - HOUR)
      const subscription = await (container.resolve("subscription") as any).createSubscriptions({
        reference: "SUB-RETRY",
        status: "active",
        customer_id: buyer.customerId,
        cart_id: cart.id,
        product_id: product.id,
        variant_id: variantId,
        frequency_interval: "week",
        frequency_value: 4,
        started_at: new Date(due.getTime() - 28 * 24 * HOUR),
        next_renewal_at: due,
        customer_snapshot: { email: EMAIL, full_name: "Retry Buyer" },
        product_snapshot: { product_id: product.id, product_title: product.title, variant_id: variantId, variant_title: "30g refill", sku: "GR-CM-R30", retail_renewal_shipping: 1 },
        pricing_snapshot: { discount_type: "percentage", discount_value: 10, label: "Subscription discount" },
        shipping_address: (savedCart as any).shipping_address,
        payment_context: { payment_provider_id: STRIPE_PROVIDER, payment_method_reference: "pm_good", customer_payment_reference: STRIPE_CUSTOMER },
      })
      subscriptionId = subscription.id
      cycleId = (await renewals().createRenewalCycles({ subscription_id: subscriptionId, scheduled_for: due, status: "scheduled" })).id
      await setStock(0)
    })

    it("waits between tries when a renewal fails before payment", async () => {
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed", attempt_count: 1, generated_order_id: null })
      expect((await cycle()).last_error).toMatch(/inventory|stock/i)

      await runScheduler()
      await runScheduler()
      expect((await cycle()).attempt_count).toBe(1)

      await renewals().updateRenewalCycles({ id: cycleId, processed_at: new Date(Date.now() - 2 * HOUR) })
      await runScheduler()
      expect((await cycle()).attempt_count).toBe(2)
      expect(fake.charges).toHaveLength(0)
    })

    it("does not pile up canceled orders when a renewal fails after its order exists", async () => {
      await setStock(5)
      await (getContainer().resolve("subscription") as any).updateSubscriptions({
        id: subscriptionId,
        payment_context: { payment_provider_id: STRIPE_PROVIDER, payment_method_reference: null },
      })
      await runScheduler()
      await runScheduler()
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed", generated_order_id: null })
      expect((await renewalOrders()).map((order) => order.status)).toEqual(["canceled"])
    })

    it("stops after the last try and still renews when staff force it", async () => {
      await runScheduler()
      await renewals().updateRenewalCycles({ id: cycleId, attempt_count: 6, processed_at: new Date(Date.now() - 1000 * HOUR) })
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed", attempt_count: 6 })

      await setStock(5)
      // Stripe confirms an off-session renewal as soon as it is created.
      fake.after = (request) => request.startsWith("create ") && fake.settle(request.slice("create ".length))
      await api.post(`/admin/renewals/${cycleId}/force`, { reason: "restocked" }, adminHeaders)
      expect(await cycle()).toMatchObject({ status: "succeeded" })
      expect(fake.charges).toHaveLength(1)
      const upcoming = await renewals().listRenewalCycles({ subscription_id: subscriptionId, status: "scheduled" })
      expect(upcoming).toHaveLength(1)
    })
  },
})
