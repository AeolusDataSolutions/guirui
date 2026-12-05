import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type {
  IAuthModuleService,
  ICustomerModuleService,
} from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { setAuthAppMetadataWorkflow } from "@medusajs/medusa/core-flows"
import { sendSubscriptionSignInEmail } from "../../../src/email/subscription-sign-in"
import { COMPANY_MODULE } from "../../../src/modules/company"
import { createEmployeesWorkflow } from "../../../src/workflows/employee/workflows"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { generatePublishableKey, generateStoreHeaders } from "../../utils/store"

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
    let storeHeaders: { headers: Record<string, string> }
    let emailCounter = 0

    const uniqueEmail = (prefix: string) => {
      emailCounter += 1
      return `${prefix}-${Date.now()}-${emailCounter}@example.com`
    }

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
      storeHeaders = generateStoreHeaders({
        publishableKey: await generatePublishableKey(container),
      })
    })

    beforeEach(() => {
      sendEmail.mockClear()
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

    it("does not attach a customer to an unfinished password registration", async () => {
      const email = uniqueEmail("unfinished")
      const auth = getContainer().resolve<IAuthModuleService>(Modules.AUTH)
      const { authIdentity } = await auth.register("emailpass", {
        body: { email, password: "fixture-password" },
      })
      expect(authIdentity?.id).toBeDefined()

      await requestCode(email)
      expect((await verifyCode(email, latestCode(email))).status).toBe(401)

      const customers = getContainer().resolve<ICustomerModuleService>(Modules.CUSTOMER)
      expect(await customers.listCustomers({ email })).toHaveLength(0)
    })
  },
})
