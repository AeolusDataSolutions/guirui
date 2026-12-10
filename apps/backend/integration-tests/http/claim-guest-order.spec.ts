import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { IAuthModuleService, ICustomerModuleService, IOrderModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { setAuthAppMetadataWorkflow } from "@medusajs/medusa/core-flows"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { buildWholesaleWorld, placeOrderThrough } from "../utils/wholesale-world"

jest.setTimeout(240_000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: Awaited<ReturnType<typeof buildWholesaleWorld>>
    let counter = 0
    const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${++counter}@example.com`

    const register = async (email: string) => {
      const container = getContainer()
      const auth = container.resolve<IAuthModuleService>(Modules.AUTH)
      const registration = await auth.register("emailpass", {
        body: { email, password: "password" },
      })
      const customer = await container
        .resolve<ICustomerModuleService>(Modules.CUSTOMER)
        .createCustomers({ email, has_account: true })
      await setAuthAppMetadataWorkflow(container).run({
        input: {
          authIdentityId: registration.authIdentity!.id,
          actorType: "customer",
          value: customer.id,
        },
      })
      const login = await api.post("/auth/customer/emailpass", { email, password: "password" })
      return {
        customer,
        headers: {
          headers: {
            ...world.retail.headers.headers,
            Authorization: `Bearer ${login.data.token}`,
          },
        },
      }
    }

    const guestOrder = async (email: string) => {
      const order = await placeOrderThrough({
        api,
        regionId: world.regionId,
        headers: world.retail.headers,
        email,
        variantId: world.retail.variantId,
        shippingOptionId: world.wholesale.shippingOptionId,
      })
      const cartId = (
        await getContainer()
          .resolve<any>("query")
          .graph({ entity: "order", fields: ["id", "cart.id"], filters: { id: order.id } })
      ).data[0].cart.id as string
      return { order, cartId }
    }

    const claim = (headers: any, body: Record<string, unknown>) =>
      api.post("/store/customers/me/claim-order", body, { ...headers, validateStatus: () => true })

    const ownerOf = async (orderId: string) =>
      (await getContainer().resolve<IOrderModuleService>(Modules.ORDER).retrieveOrder(orderId)).customer_id

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      world = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("requires an authenticated customer", async () => {
      const res = await claim(world.retail.headers, { order_id: "order_x", cart_id: "cart_x" })
      expect(res.status).toBe(401)
    })

    it("moves the just-placed guest order to the new account and lists it", async () => {
      const email = uniqueEmail("claim")
      const { order, cartId } = await guestOrder(email)
      const guestId = await ownerOf(order.id)
      const { customer, headers } = await register(email.toUpperCase())
      expect(guestId).not.toBe(customer.id)

      const res = await claim(headers, { order_id: order.id, cart_id: cartId })
      expect(res.status).toBe(200)
      expect(res.data).toEqual({ order_id: order.id, claimed: true })
      expect(await ownerOf(order.id)).toBe(customer.id)

      const list = await api.get("/store/orders", headers)
      expect(list.data.orders.map((o: { id: string }) => o.id)).toContain(order.id)
    })

    it("is idempotent for the same account", async () => {
      const email = uniqueEmail("idem")
      const { order, cartId } = await guestOrder(email)
      const { customer, headers } = await register(email)

      expect((await claim(headers, { order_id: order.id, cart_id: cartId })).status).toBe(200)
      const again = await claim(headers, { order_id: order.id, cart_id: cartId })
      expect(again.status).toBe(200)
      expect(again.data).toEqual({ order_id: order.id, claimed: false })
      expect(await ownerOf(order.id)).toBe(customer.id)
    })

    it("answers 404 for a wrong cart id without moving the order", async () => {
      const email = uniqueEmail("wrongcart")
      const { order } = await guestOrder(email)
      const before = await ownerOf(order.id)
      const { headers } = await register(email)

      const res = await claim(headers, { order_id: order.id, cart_id: "cart_not_the_one" })
      expect(res.status).toBe(404)
      expect(await ownerOf(order.id)).toBe(before)
    })

    it("answers 403 when the order email differs from the account email", async () => {
      const { order, cartId } = await guestOrder(uniqueEmail("victim"))
      const before = await ownerOf(order.id)
      const { headers } = await register(uniqueEmail("attacker"))

      const res = await claim(headers, { order_id: order.id, cart_id: cartId })
      expect(res.status).toBe(403)
      expect(await ownerOf(order.id)).toBe(before)
    })

    it("rejects an order that already belongs to another registered account", async () => {
      const email = uniqueEmail("owned")
      const { order, cartId } = await guestOrder(email)
      // Another registered record that differs from the claimant only by email case.
      const first = await getContainer()
        .resolve<ICustomerModuleService>(Modules.CUSTOMER)
        .createCustomers({ email, has_account: true })
      await getContainer()
        .resolve<IOrderModuleService>(Modules.ORDER)
        .updateOrders(order.id, { customer_id: first.id })
      const second = await register(email.toUpperCase())

      const res = await claim(second.headers, { order_id: order.id, cart_id: cartId })
      expect(res.status).toBe(409)
      expect(await ownerOf(order.id)).toBe(first.id)
    })

    it("rejects an order older than seven days", async () => {
      const email = uniqueEmail("old")
      const { order, cartId } = await guestOrder(email)
      const { headers } = await register(email)
      await getContainer()
        .resolve("__pg_connection__")
        .raw("update \"order\" set created_at = now() - interval '8 days' where id = ?", [order.id])

      const res = await claim(headers, { order_id: order.id, cart_id: cartId })
      expect(res.status).toBe(403)
    })

    it("validates the body", async () => {
      const { headers } = await register(uniqueEmail("body"))
      const res = await claim(headers, { order_id: "order_x" })
      expect(res.status).toBe(400)
    })
  },
})
