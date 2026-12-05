import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { IAuthModuleService, ICustomerModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { setAuthAppMetadataWorkflow } from "@medusajs/medusa/core-flows"
import { sendSubscriptionSignInEmail } from "../../../src/email/subscription-sign-in"
import { COMPANY_MODULE } from "../../../src/modules/company"
import { createEmployeesWorkflow } from "../../../src/workflows/employee/workflows"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { buildWholesaleWorld, createCart } from "../../utils/wholesale-world"

jest.mock("../../../src/email/subscription-sign-in", () => ({
  sendSubscriptionSignInEmail: jest.fn(),
}))

jest.setTimeout(240_000)

const environment: Record<string, string> = {
  SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
  REDIS_URL: process.env.REDIS_URL || "redis://127.0.0.1:6379",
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

    const createPasswordlessCustomer = async (email: string) => {
      const container = getContainer()
      const authModule = container.resolve<IAuthModuleService>(Modules.AUTH)
      const identity = await authModule.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: email,
            provider_metadata: {},
          },
        ],
      })

      const customerService =
        container.resolve<ICustomerModuleService>(Modules.CUSTOMER)
      const customer = await customerService.createCustomers({
        email,
        has_account: true,
      })

      await setAuthAppMetadataWorkflow(container).run({
        input: {
          authIdentityId: identity.id,
          actorType: "customer",
          value: customer.id,
        },
      })

      return { customer, identity }
    }

    const createEmployee = async (customerId: string) => {
      const container = getContainer()
      const companyModule = container.resolve(COMPANY_MODULE) as unknown as {
        createCompanies: (
          data: Record<string, unknown>,
        ) => Promise<{ id: string }>
      }
      const company = await companyModule.createCompanies({
        name: `Employee Co ${Date.now()}`,
        email: `company-${Date.now()}@example.com`,
        phone: "",
        address: null,
        city: null,
        state: null,
        zip: null,
        country: "us",
        logo_url: null,
        currency_code: "usd",
        spending_limit_reset_frequency: null,
      })

      await createEmployeesWorkflow(container).run({
        input: {
          employeeData: {
            company_id: company.id,
            customer_id: customerId,
            is_admin: false,
            spending_limit: 0,
          },
          customerId,
        },
      })
    }

    const enableMfa = async (authIdentityId: string) => {
      const authModule = getContainer().resolve(Modules.AUTH) as unknown as {
        authMfaFactorService_: {
          create: (data: Record<string, unknown>) => Promise<unknown>
        }
      }

      await authModule.authMfaFactorService_.create({
        auth_identity_id: authIdentityId,
        provider: "totp",
        status: "enabled",
        provider_metadata: {},
      })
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

    it("preserves the registered identity and password when a guest used the same email", async () => {
      const email = uniqueEmail("existing")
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

      const loginMe = await api.get(
        "/store/customers/me",
        bearer(login.data.token),
      )
      expect(loginMe.data.customer.id).toBe(existing.customer.id)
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

    it("refuses a passwordless token for an admin user's email", async () => {
      const email = "admin@medusa.js"

      const requested = await requestCode(email)
      expect(requested.status).toBe(202)

      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(401)
    })

    it("refuses a company employee customer", async () => {
      const email = uniqueEmail("employee")
      const { customer } = await createPasswordlessCustomer(email)
      await createEmployee(customer.id)

      await requestCode(email)
      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(401)
    })

    it("refuses an identity with an enabled MFA factor", async () => {
      const email = uniqueEmail("mfa")
      const { identity } = await createPasswordlessCustomer(email)
      await enableMfa(identity.id)

      await requestCode(email)
      const verified = await verifyCode(email, latestCode(email))
      expect(verified.status).toBe(401)
    })
  },
})
