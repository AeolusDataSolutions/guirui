import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { IAuthModuleService, ICustomerModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { setAuthAppMetadataWorkflow } from "@medusajs/medusa/core-flows"
import { sendSubscriptionSignInEmail } from "../../../src/email/subscription-sign-in"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { buildWholesaleWorld, createCart } from "../../utils/wholesale-world"

jest.mock("../../../src/email/subscription-sign-in", () => ({
  sendSubscriptionSignInEmail: jest.fn(),
}))

jest.setTimeout(240_000)

const environment: Record<string, string> = {
  SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
  REDIS_URL: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  JWT_SECRET: process.env.JWT_SECRET || "fixture-subscription-sign-in-secret",
  SMTP_ENABLED: "true",
  SMTP_HOST: "capture.example.test",
  SMTP_USER: "smtp-test",
  SMTP_PASSWORD: "fixture",
  SMTP_FROM: "orders@example.test",
}

// medusa-config.ts is read before the runner applies its `env` option, so the
// feature flag and Redis/SMTP settings have to exist at module load time too.
const previousEnvironment = new Map<string, string | undefined>()
for (const [key, value] of Object.entries(environment)) {
  previousEnvironment.set(key, process.env[key])
  process.env[key] = value
}

afterAll(() => {
  for (const [key, value] of previousEnvironment) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
})

medusaIntegrationTestRunner({
  env: environment,
  testSuite: ({ api, getContainer }) => {
    const sendEmail = jest.mocked(sendSubscriptionSignInEmail)
    let world: Awaited<ReturnType<typeof buildWholesaleWorld>>
    let storeHeaders: { headers: Record<string, string> }
    let emailCounter = 0

    const uniqueEmail = (prefix: string) => {
      emailCounter += 1
      return `${prefix}-${Date.now()}-${emailCounter}@example.com`
    }

    const bearer = (token: string) => ({
      headers: {
        ...storeHeaders.headers,
        Authorization: `Bearer ${token}`,
      },
    })

    const requestCode = (email: string) =>
      api.post("/store/subscription-sign-in/request", { email }, storeHeaders)

    const verifyCode = (email: string, code: string) =>
      api.post(
        "/store/subscription-sign-in/verify",
        { email, code },
        { ...storeHeaders, validateStatus: () => true },
      )

    const latestCode = (email: string): string => {
      const call = [...sendEmail.mock.calls]
        .reverse()
        .find(([message]) => message.to === email.toLowerCase())

      if (!call) {
        throw new Error(`No sign-in email was captured for ${email}`)
      }

      return call[0].code
    }

    const createPasswordCustomer = async (email: string) => {
      const container = getContainer()
      const authModule = container.resolve<IAuthModuleService>(Modules.AUTH)
      const registration = await authModule.register("emailpass", {
        body: { email, password: "password" },
      })

      if (!registration.success || !registration.authIdentity) {
        throw new Error("Could not create the password identity fixture")
      }

      const customerService =
        container.resolve<ICustomerModuleService>(Modules.CUSTOMER)
      const customer = await customerService.createCustomers({
        email,
        has_account: true,
      })

      await setAuthAppMetadataWorkflow(container).run({
        input: {
          authIdentityId: registration.authIdentity.id,
          actorType: "customer",
          value: customer.id,
        },
      })

      return { customer, authIdentity: registration.authIdentity }
    }

    beforeAll(async () => {
      sendEmail.mockResolvedValue(undefined)
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      world = await buildWholesaleWorld({ api, adminHeaders, container })
      storeHeaders = world.retail.headers
    })

    beforeEach(() => {
      sendEmail.mockClear()
    })

    it("creates one customer with no usable password for a new verified address", async () => {
      const email = uniqueEmail("new")

      const requested = await requestCode(email)
      expect(requested.status).toBe(202)
      expect(requested.data).toEqual({ accepted: true })

      const code = latestCode(email)
      expect(code).toMatch(/^\d{6}$/)

      const verified = await verifyCode(email, code)
      expect(verified.status).toBe(200)
      expect(typeof verified.data.token).toBe("string")

      const me = await api.get("/store/customers/me", bearer(verified.data.token))
      expect(me.status).toBe(200)
      expect(me.data.customer.email).toBe(email)

      const customerService =
        getContainer().resolve<ICustomerModuleService>(Modules.CUSTOMER)
      const customers = await customerService.listCustomers({ email })
      const exact = customers.filter(
        (customer) => customer.email.toLowerCase() === email,
      )
      expect(exact).toHaveLength(1)
      expect(exact[0].has_account).toBe(true)

      const authModule = getContainer().resolve<IAuthModuleService>(Modules.AUTH)
      const providers = await authModule.listProviderIdentities({
        provider: "emailpass",
        entity_id: email,
      })
      expect(providers).toHaveLength(1)
      expect(providers[0].provider_metadata?.password).toBeUndefined()
    })

    it("resolves an existing password customer to the same id and keeps password login working", async () => {
      const email = uniqueEmail("existing")
      const existing = await createPasswordCustomer(email)

      const requested = await requestCode(email)
      expect(requested.status).toBe(202)

      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(200)

      const me = await api.get("/store/customers/me", bearer(verified.data.token))
      expect(me.data.customer.id).toBe(existing.customer.id)

      const login = await api.post("/auth/customer/emailpass", {
        email,
        password: "password",
      })
      expect(login.status).toBe(200)

      const loginMe = await api.get(
        "/store/customers/me",
        bearer(login.data.token),
      )
      expect(loginMe.data.customer.id).toBe(existing.customer.id)
    })

    it("keeps the linked registered customer when a guest row shares the email", async () => {
      const email = uniqueEmail("linked-guest")
      const existing = await createPasswordCustomer(email)
      await getContainer().resolve<ICustomerModuleService>(Modules.CUSTOMER)
        .createCustomers({ email, has_account: false })

      const requested = await requestCode(email)
      expect(requested.status).toBe(202)

      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(200)

      const me = await api.get("/store/customers/me", bearer(verified.data.token))
      expect(me.data.customer.id).toBe(existing.customer.id)

      const login = await api.post("/auth/customer/emailpass", {
        email,
        password: "password",
      })
      expect(login.status).toBe(200)
    })

    it("fails closed when two registered customers share the same email", async () => {
      const email = uniqueEmail("ambiguous")
      const registered = await createPasswordCustomer(email)
      const customerService =
        getContainer().resolve<ICustomerModuleService>(Modules.CUSTOMER)
      const second = await customerService.createCustomers({
        email: email.toUpperCase(),
        has_account: true,
      })

      const requested = await requestCode(email.toUpperCase())
      expect(requested.status).toBe(202)

      const verified = await verifyCode(
        email.toUpperCase(),
        latestCode(email),
      )
      expect(verified.status).toBe(401)
      expect(verified.data.token).toBeUndefined()

      const customers = await customerService.listCustomers({ id: [registered.customer.id, second.id] })
      const exact = customers.filter(
        (customer) => customer.email.toLowerCase() === email,
      )
      expect(exact).toHaveLength(2)
      expect(exact.every((customer) => customer.has_account)).toBe(true)
      expect(exact.map((customer) => customer.id).sort()).toEqual(
        [registered.customer.id, second.id].sort(),
      )
    })

    it("attaches the existing guest refill cart to the verified customer", async () => {
      const email = uniqueEmail("checkout")
      const cart = await createCart({ api, regionId: world.regionId, headers: storeHeaders, email })
      const cadence = { is_subscription: true, frequency_interval: "week", frequency_value: 4 }
      await api.post(`/store/carts/${cart.id}/line-items`, {
        variant_id: world.retail.variantId,
        quantity: 1,
        metadata: cadence,
      }, storeHeaders)

      await requestCode(email)
      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(200)
      const session = bearer(verified.data.token)
      const { data: { customer } } = await api.get("/store/customers/me", session)
      const { data: { cart: attached } } = await api.post(`/store/carts/${cart.id}/customer`, {}, session)

      expect(attached).toMatchObject({ id: cart.id, region_id: world.regionId, email })
      expect(attached.customer?.id ?? attached.customer_id).toBe(customer.id)
      expect(attached.items).toEqual([
        expect.objectContaining({ variant_id: world.retail.variantId, quantity: 1, metadata: cadence }),
      ])
    })

    it("consumes a code exactly once under concurrent verify and rejects replay", async () => {
      const email = uniqueEmail("concurrent")
      await requestCode(email)
      const code = latestCode(email)

      const [first, second] = await Promise.all([
        verifyCode(email, code),
        verifyCode(email, code),
      ])
      const statuses = [first.status, second.status].sort((left, right) => left - right)
      expect(statuses).toEqual([200, 401])

      const replay = await verifyCode(email, code)
      expect(replay.status).toBe(401)
    })

    it("promotes an existing guest customer instead of creating a duplicate", async () => {
      const email = uniqueEmail("guest")
      const customerService =
        getContainer().resolve<ICustomerModuleService>(Modules.CUSTOMER)
      const guest = await customerService.createCustomers({
        email,
        has_account: false,
      })

      const requested = await requestCode(email)
      expect(requested.status).toBe(202)

      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(200)

      const me = await api.get("/store/customers/me", bearer(verified.data.token))
      expect(me.data.customer.id).toBe(guest.id)

      const customers = await customerService.listCustomers({ email })
      const exact = customers.filter(
        (customer) => customer.email.toLowerCase() === email,
      )
      expect(exact).toHaveLength(1)
      expect(exact[0].id).toBe(guest.id)
      expect(exact[0].has_account).toBe(true)

      const authModule = getContainer().resolve<IAuthModuleService>(Modules.AUTH)
      const providers = await authModule.listProviderIdentities({
        provider: "emailpass",
        entity_id: email,
      })
      expect(providers).toHaveLength(1)
      const identity = await authModule.retrieveAuthIdentity(
        providers[0].auth_identity_id!,
        { relations: ["provider_identities"] },
      )
      expect(identity.app_metadata?.customer_id).toBe(guest.id)
    })

    it("matches case-insensitively while treating underscore literally", async () => {
      const suffix = `${Date.now()}-${(emailCounter += 1)}`
      const underscoreEmail = `a_b-${suffix}@example.com`
      const wildcardEmail = `axb-${suffix}@example.com`
      const underscore = await createPasswordCustomer(underscoreEmail)
      const wildcard = await createPasswordCustomer(wildcardEmail)

      const requestedEmail = underscoreEmail.toUpperCase()
      await requestCode(requestedEmail)
      const verified = await verifyCode(
        requestedEmail,
        latestCode(underscoreEmail),
      )
      expect(verified.status).toBe(200)

      const me = await api.get("/store/customers/me", bearer(verified.data.token))
      expect(me.data.customer.id).toBe(underscore.customer.id)
      expect(me.data.customer.id).not.toBe(wildcard.customer.id)
    })
  },
})
