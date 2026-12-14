import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { IAuthModuleService, ICustomerModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { setAuthAppMetadataWorkflow } from "@medusajs/medusa/core-flows"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { buildWholesaleWorld, placeOrderThrough } from "../utils/wholesale-world"

jest.setTimeout(240_000)

const NOT_FOUND = "We couldn't find an order with that number under your account email."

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

    const guestOrder = (email: string) =>
      placeOrderThrough({
        api,
        regionId: world.regionId,
        headers: world.retail.headers,
        email,
        variantId: world.retail.variantId,
        shippingOptionId: world.wholesale.shippingOptionId,
      })

    // The limiter is per client IP and the suite shares one process.
    const request = (headers: any, body: Record<string, unknown>) =>
      api.post("/store/orders/transfer-request", body, {
        headers: {
          ...headers.headers,
          "cf-connecting-ip": `203.0.113.${++counter % 250}`,
        },
        validateStatus: () => true,
      })

    const codeOf = async (orderId: string) => {
      const res = await api.get(`/store/orders/${orderId}?fields=+order_code.code`, world.retail.headers)
      return res.data.order.order_code.code as string
    }

    const transferChanges = async (orderId: string) =>
      (
        await getContainer()
          .resolve<any>("query")
          .graph({
            entity: "order_change",
            fields: ["id", "status", "change_type", "actions.action", "actions.reference_id", "actions.details"],
            filters: { order_id: orderId, change_type: "transfer" },
          })
      ).data as Array<{ status: string; actions: Array<{ reference_id: string; details: { token: string } }> }>

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      world = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("requires an authenticated customer", async () => {
      const res = await request(world.retail.headers, { order_code: "GR-AAAAAA" })
      expect(res.status).toBe(401)
    })

    it("rejects something that is not an order code", async () => {
      const { headers } = await register(uniqueEmail("badnum"))
      const res = await request(headers, { order_code: "order_01ABC" })
      expect(res.status).toBe(400)
    })

    it("no longer accepts the sequential order number", async () => {
      const email = uniqueEmail("seq")
      const order = await guestOrder(email)
      const { headers } = await register(email)

      for (const body of [
        { order_code: order.display_id },
        { order_code: String(order.display_id) },
        { order_number: order.display_id },
      ]) {
        const res = await request(headers, body)
        expect(res.status).toBe(400)
      }
      expect(await transferChanges(order.id)).toHaveLength(0)
    })

    it("gives a completed cart's order a public code, the same one on every read", async () => {
      const order = await guestOrder(uniqueEmail("code"))
      const first = await codeOf(order.id)
      expect(first).toMatch(/^GR-[0-9A-HJKMNP-TV-Z]{6}$/)
      expect(await codeOf(order.id)).toBe(first)
    })

    it("rejects a client-supplied email field", async () => {
      const email = uniqueEmail("extra")
      const order = await guestOrder(email)
      const { headers } = await register(email)

      const res = await request(headers, { order_code: await codeOf(order.id), email })

      expect(res.status).toBe(400)
      expect(await transferChanges(order.id)).toHaveLength(0)
    })

    it("requests a transfer to the caller for the order placed with their account email", async () => {
      const email = uniqueEmail("guest")
      const order = await guestOrder(email.toUpperCase())
      const { customer, headers } = await register(email)

      const res = await request(headers, { order_code: await codeOf(order.id) })

      expect(res.status).toBe(200)
      expect(res.data).toEqual({ order_code: await codeOf(order.id), email })

      const changes = await transferChanges(order.id)
      expect(changes).toHaveLength(1)
      expect(changes[0].status).toBe("requested")
      expect(changes[0].actions[0].reference_id).toBe(customer.id)
      expect(changes[0].actions[0].details.token).toEqual(expect.any(String))
    })

    it("reads a lowercase, #-prefixed and padded code", async () => {
      const email = uniqueEmail("hash")
      const order = await guestOrder(email)
      const { headers } = await register(email)

      const res = await request(headers, { order_code: ` #${(await codeOf(order.id)).toLowerCase()} ` })

      expect(res.status).toBe(200)
      expect(await transferChanges(order.id)).toHaveLength(1)
    })

    it("answers the same 404 when the order email is not the account email and for a wrong number, and creates nothing", async () => {
      const order = await guestOrder(uniqueEmail("hidden"))
      const { headers } = await register(uniqueEmail("snoop"))

      const wrongEmail = await request(headers, { order_code: await codeOf(order.id) })
      const wrongNumber = await request(headers, { order_code: "GR-ZZZZZZ" })

      expect(wrongEmail.status).toBe(404)
      expect(wrongNumber.status).toBe(404)
      expect(wrongEmail.data.message).toBe(NOT_FOUND)
      expect(wrongNumber.data.message).toBe(NOT_FOUND)
      expect(await transferChanges(order.id)).toHaveLength(0)
    })

    it("answers 409 when the order is already in the caller's account", async () => {
      const email = uniqueEmail("mine")
      const order = await guestOrder(email)
      const { customer, headers } = await register(email)
      const code = await codeOf(order.id)
      await getContainer()
        .resolve<any>(Modules.ORDER)
        .updateOrders(order.id, { customer_id: customer.id })

      const res = await request(headers, { order_code: code })

      expect(res.status).toBe(409)
      expect(res.data.message).toBe("This order is already in your account.")
      expect(await transferChanges(order.id)).toHaveLength(0)
    })
  },
})
