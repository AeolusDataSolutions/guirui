import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { buildWholesaleWorld, createCart, registerBuyer } from "../../utils/wholesale-world"
import { FakeStripe, STRIPE_CUSTOMER, STRIPE_PROVIDER, installFakeStripe } from "../../utils/fake-stripe"

jest.setTimeout(240_000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: Awaited<ReturnType<typeof buildWholesaleWorld>>
    let buyer: { customerId: string; token: string }
    let starterVariantId: string
    let refillVariantId: string
    let shippingOptionId: string
    let fake: FakeStripe
    const headers = () => ({ headers: { ...world.retail.headers.headers, Authorization: `Bearer ${buyer.token}` } })
    const ownerHeaders = {
      get headers() {
        return headers().headers
      },
    }

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      world = await buildWholesaleWorld({ api, adminHeaders, container })
      buyer = await registerBuyer({ api, headers: world.retail.headers, email: "mixed-checkout@example.com" })
      fake = new FakeStripe()
      await installFakeStripe(container, fake, { regionId: world.regionId, customerId: buyer.customerId })

      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: options } = await query.graph({
        entity: "shipping_option",
        fields: ["id", "service_zone_id", "shipping_profile_id", "provider_id"],
        filters: {},
      })
      const template = options[0]
      shippingOptionId = (
        await api.post(
          "/admin/shipping-options",
          {
            name: "Standard",
            service_zone_id: template.service_zone_id,
            shipping_profile_id: template.shipping_profile_id,
            provider_id: template.provider_id,
            price_type: "flat",
            type: { label: "Standard", description: "Standard", code: "standard" },
            prices: [{ currency_code: "usd", amount: 8 }],
          },
          adminHeaders,
        )
      ).data.shipping_option.id

      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Mixed checkout matcha",
            handle: "mixed-checkout-matcha",
            status: "published",
            shipping_profile_id: template.shipping_profile_id,
            sales_channels: [{ id: world.retail.channelId }],
            options: [{ title: "size", values: ["tin", "refill"] }],
            variants: [
              { title: "Starter tin", sku: "GR-CM-T30", manage_inventory: false, options: { size: "tin" }, prices: [{ currency_code: "usd", amount: 100 }] },
              { title: "30g refill", sku: "GR-CM-R30", manage_inventory: false, options: { size: "refill" }, prices: [{ currency_code: "usd", amount: 28 }] },
            ],
          },
          adminHeaders,
        )
      ).data.product
      starterVariantId = product.variants.find((variant: { sku: string }) => variant.sku === "GR-CM-T30").id
      refillVariantId = product.variants.find((variant: { sku: string }) => variant.sku === "GR-CM-R30").id

      await (container.resolve("planOffer") as any).createPlanOffers({
        name: "mixed checkout refill",
        scope: "variant",
        product_id: product.id,
        variant_id: refillVariantId,
        is_enabled: true,
        allowed_frequencies: [{ interval: "week", value: 4 }],
        discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value: 50 }],
      })
    })

    beforeEach(() => {
      process.env.SUBSCRIPTION_ENROLLMENT_ENABLED = "true"
      process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES = "us"
      process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "true"
      process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED = "true"
    })

    afterAll(() => {
      delete process.env.SUBSCRIPTION_ENROLLMENT_ENABLED
      delete process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES
      delete process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED
      delete process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED
    })

    it("completes a mixed cart once and creates one subscription per subscription line", async () => {
      const cart = await createCart({ api, regionId: world.regionId, headers: ownerHeaders, email: "mixed-checkout@example.com" })
      const subscriptionMetadata = { is_subscription: true, frequency_interval: "week", frequency_value: 4 }
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: world.retail.variantId, quantity: 1 }, ownerHeaders)
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: starterVariantId, quantity: 1, metadata: subscriptionMetadata }, ownerHeaders)
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: refillVariantId, quantity: 1, metadata: subscriptionMetadata }, ownerHeaders)
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: shippingOptionId }, ownerHeaders)
      // The storefront syncs subscription discounts before it starts payment.
      // Doing it here keeps the later workflow sync a no-op, so the payment
      // session is not invalidated by a line-item change.
      const synced = await api.post(`/store/carts/${cart.id}/sync-subscription-pricing`, {}, ownerHeaders)
      expect(synced.data).toMatchObject({ has_subscription_items: true, adjustments_changed: true })
      const { data: [pricedCart] } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "cart",
        fields: ["id", "items.metadata", "items.adjustments.provider_id", "items.adjustments.amount"],
        filters: { id: cart.id },
      })
      const pricedSubscriptions = (pricedCart.items ?? []).filter((item: any) => item.metadata?.is_subscription)
      expect(pricedSubscriptions).toHaveLength(2)
      for (const line of pricedSubscriptions) {
        expect(line?.adjustments?.some((adjustment: any) => adjustment?.provider_id === "subscription_discount")).toBe(true)
      }

      // The test region only has the system provider, and the payment-session
      // guard rightly refuses it for a subscription cart. Create the session
      // through the payment module once the cart is complete, with the same
      // reusable reference a confirmed Stripe session would carry.
      const cartNow = (await api.get(`/store/carts/${cart.id}`, ownerHeaders)).data.cart
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, ownerHeaders)).data.payment_collection
      const payment = getContainer().resolve(Modules.PAYMENT) as any
      const session = await payment.createPaymentSession(collection.id, {
        provider_id: STRIPE_PROVIDER,
        amount: cartNow.total,
        currency_code: cartNow.currency_code,
        data: { payment_method: "pm_good", customer: STRIPE_CUSTOMER },
      })
      // The fake card provider opens the intent as requires_confirmation; settle
      // it so card completion can authorize the session as Stripe would.
      fake.settle(String((session as { data?: { id?: string } }).data?.id ?? "pi_1"))

      const url = `/store/carts/${cart.id}/complete-with-subscriptions`
      const first = await api.post(url, {}, ownerHeaders).catch((error) => error.response)
      expect(first.status).toBe(200)
      expect(first.data.type).toBe("order")
      expect(first.data.order.items).toHaveLength(3)
      expect(first.data.subscriptions).toHaveLength(2)

      const code = (await (getContainer().resolve("orderCode") as any).listOrderCodes({ order_id: first.data.order.id }))[0].code as string
      expect(first.data.subscriptions.map((subscription: { reference: string }) => subscription.reference).sort()).toEqual([
        `SUB-${code.slice(3)}`,
        `SUB-${code.slice(3)}-2`,
      ])

      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data: [orderDetail] } = await query.graph({
        entity: "order",
        fields: ["id", "items.id", "items.variant_id", "items.metadata", "items.adjustments.provider_id", "items.adjustments.amount"],
        filters: { id: first.data.order.id },
      })
      const orderItems = orderDetail.items ?? []
      const oneTimeLine = orderItems.find((item: any) => item?.variant_id === world.retail.variantId)
      expect(oneTimeLine?.adjustments ?? []).toHaveLength(0)
      const subscriptionLines = orderItems.filter((item: any) => item?.metadata?.is_subscription)
      expect(subscriptionLines).toHaveLength(2)
      for (const line of subscriptionLines) {
        expect(line?.adjustments?.some((adjustment: any) => adjustment?.provider_id === "subscription_discount")).toBe(true)
      }

      for (const subscription of first.data.subscriptions) {
        expect(subscription.product_snapshot.retail_renewal_shipping).toBe(1)
        const { data } = await query.graph({
          entity: "cart",
          fields: ["id", "metadata", "items.id", "items.quantity", "items.variant_id", "shipping_methods.id"],
          filters: { id: subscription.cart_id },
        })
        expect(data[0]).toMatchObject({ id: subscription.cart_id, metadata: { renewal_template: true, source_order_id: first.data.order.id } })
        expect(data[0].items).toHaveLength(1)
        expect(Number(data[0].items?.[0]?.quantity)).toBe(1)
        expect(data[0].items?.[0]?.variant_id).toBe(refillVariantId)
        expect(data[0].shipping_methods ?? []).toHaveLength(0)
      }

      // One order holds both subscriptions, and a subscription can still gain
      // more orders: renewals link each renewal order to it the same way.
      const { data: orderLinks } = await query.graph({
        entity: "subscription_order",
        fields: ["subscription_id", "order_id"],
        filters: { order_id: first.data.order.id },
      })
      expect(orderLinks.map((row: any) => row.subscription_id).sort()).toEqual(
        first.data.subscriptions.map((subscription: { id: string }) => subscription.id).sort()
      )
      const orderModule = getContainer().resolve(Modules.ORDER) as any
      const [renewalOrder] = await orderModule.createOrders([
        { currency_code: cartNow.currency_code, email: "mixed-checkout@example.com", region_id: world.regionId },
      ])
      const link = getContainer().resolve(ContainerRegistrationKeys.LINK)
      const renewingSubscriptionId = first.data.subscriptions[0].id
      await link.create({
        subscription: { subscription_id: renewingSubscriptionId },
        [Modules.ORDER]: { order_id: renewalOrder.id },
      })
      const { data: subscriptionLinks } = await query.graph({
        entity: "subscription_order",
        fields: ["order_id"],
        filters: { subscription_id: renewingSubscriptionId },
      })
      expect(subscriptionLinks.map((row: any) => row.order_id).sort()).toEqual(
        [first.data.order.id, renewalOrder.id].sort()
      )

      const second = await api.post(url, {}, ownerHeaders).catch((error) => error.response)
      expect(second.status).toBe(200)
      expect(second.data.subscriptions.map((subscription: { id: string }) => subscription.id).sort()).toEqual(
        first.data.subscriptions.map((subscription: { id: string }) => subscription.id).sort()
      )

      // The admin order page lists every subscription the order started.
      const adminList = await api.get(`/admin/orders/${first.data.order.id}/subscriptions`, adminHeaders)
      expect(adminList.status).toBe(200)
      expect(adminList.data.subscriptions.map((row: { id: string }) => row.id).sort()).toEqual(
        first.data.subscriptions.map((subscription: { id: string }) => subscription.id).sort()
      )
      expect(adminList.data.subscriptions[0]).toMatchObject({
        frequency_interval: "week",
        frequency_value: 4,
        product_title: "Mixed checkout matcha",
      })

      // One card change moves every subscription that renewed with the old card.
      const cardUpdate = await api.post(
        `/store/customers/me/subscriptions/${first.data.subscriptions[0].id}/payment-method-all`,
        { payment_method_id: "pm_bad" },
        ownerHeaders
      )
      expect(cardUpdate.status).toBe(200)
      expect(cardUpdate.data.failed_ids).toEqual([])
      expect(cardUpdate.data.updated_ids.sort()).toEqual(
        first.data.subscriptions.map((subscription: { id: string }) => subscription.id).sort()
      )
      const { data: afterCardUpdate } = await query.graph({
        entity: "subscription",
        fields: ["id", "payment_context"],
        filters: { id: first.data.subscriptions.map((subscription: { id: string }) => subscription.id) },
      })
      for (const row of afterCardUpdate as { payment_context?: { payment_method_reference?: string } }[]) {
        expect(row.payment_context?.payment_method_reference).toBe("pm_bad")
      }

      // Adding a card starts a SetupIntent on the subscription's own Stripe customer.
      const setupUrl = `/store/customers/me/subscriptions/${first.data.subscriptions[0].id}/payment-method-setup`
      const setup = await api.post(setupUrl, {}, ownerHeaders)
      expect(setup.status).toBe(200)
      expect(setup.data).toEqual({
        provider_id: STRIPE_PROVIDER,
        client_secret: expect.stringMatching(/^seti_\d+_secret_fake$/),
      })
      expect(fake.setups.at(-1)).toMatchObject({
        customer: STRIPE_CUSTOMER,
        usage: "off_session",
        payment_method_types: ["card"],
      })

      // Another customer cannot start a card setup on this subscription.
      const stranger = await registerBuyer({ api, headers: world.retail.headers, email: "card-stranger@example.com" })
      const strangerSetup = await api
        .post(
          setupUrl,
          {},
          { headers: { ...world.retail.headers.headers, Authorization: `Bearer ${stranger.token}` } }
        )
        .catch((error: { response: unknown }) => error.response)
      expect(strangerSetup.status).toBe(404)
      expect(fake.setups.length).toBe(
        fake.setups.filter((setupRow) => setupRow.customer === STRIPE_CUSTOMER).length
      )
    })
    it("answers 404 when the mixed checkout flag is off", async () => {
      process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED = "false"
      const res = await api.post("/store/carts/cart_missing/complete-with-subscriptions", {}, ownerHeaders).catch((error) => error.response)
      expect(res.status).toBe(404)
    })
  },
})
