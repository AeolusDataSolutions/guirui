import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import {
  applyForWholesale,
  buildWholesaleWorld,
  registerBuyer,
  registerIdentity,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// The auth rate limiter allows 20 auth-tier requests per 15 minutes for the
// whole spec file, and the application route is in that tier. Cases that need
// many buyers live in application-validation.spec.ts.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)

    const customersWithEmail = async (email: string) =>
      (
        await query().graph({
          entity: "customer",
          fields: ["id", "email", "metadata", "has_account", "employee.company_id"],
          filters: { email },
        })
      ).data

    const companyCount = async () =>
      (await query().graph({ entity: "companies", fields: ["id"] })).data.length

    const employeeCount = async () =>
      (await query().graph({ entity: "employees", fields: ["id"] })).data.length

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("creates a pending company, an admin employee and a customer tagged signup_channel wholesale for a new applicant", async () => {
      const email = "new-applicant@example.com"
      const token = await registerIdentity({ api, email })

      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
      })
      expect(res.status).toBe(201)
      expect(res.data.company).toMatchObject({
        name: "Test Cafe",
        status: "pending",
        currency_code: "usd",
        country: "us",
        business_type: "cafe",
        email,
      })
      // Internal fields stay out of the buyer response.
      for (const field of [
        "notes",
        "approved_by",
        "us_ein",
        "ca_gst_hst_number",
        "resale_certificate_file_id",
      ]) {
        expect(res.data.company).not.toHaveProperty(field)
      }

      const admin = (
        await api.get(`/admin/companies/${res.data.company.id}`, adminHeaders)
      ).data.company
      expect(admin.status).toBe("pending")
      expect(admin.employees).toHaveLength(1)
      expect(admin.employees[0]).toMatchObject({
        is_admin: true,
        spending_limit: 0,
      })

      const customers = await customersWithEmail(email)
      expect(customers).toHaveLength(1)
      expect(customers[0].metadata).toMatchObject({
        signup_channel: "wholesale",
      })
      expect(customers[0].employee?.company_id).toBe(res.data.company.id)
    })

    it("falls back to the contact name when the company name is blank", async () => {
      const email = "no-company-name@example.com"
      const token = await registerIdentity({ api, email })

      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { company: { name: "" } },
      })

      expect(res.status).toBe(201)
      expect(res.data.company).toMatchObject({ name: "Ada", status: "pending" })
    })

    it("attaches the company to an existing retail customer and creates no second customer", async () => {
      const email = "retail-first@example.com"
      const { customerId, token } = await registerBuyer({
        api,
        headers: w.retail.headers,
        email,
      })

      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
      })
      expect(res.status).toBe(201)

      const customers = await customersWithEmail(email)
      expect(customers).toHaveLength(1)
      expect(customers[0].id).toBe(customerId)
      expect(customers[0].metadata?.signup_channel).toBeUndefined()

      expect(customers[0].employee?.company_id).toBe(res.data.company.id)
    })

    it("returns the same company when the customer applies twice", async () => {
      const email = "twice@example.com"
      const { token } = await registerBuyer({
        api,
        headers: w.wholesale.headers,
        email,
      })

      const first = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
      })
      const second = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { company: { name: "A different name" } },
      })

      expect(second.status).toBe(201)
      expect(second.data.company.id).toBe(first.data.company.id)
      expect(second.data.company.name).toBe("Test Cafe")
      expect(await companyCount()).toBe(1)
      expect(await employeeCount()).toBe(1)
    })

    it("returns the same company when a brand new applicant resubmits with the token from before the customer existed", async () => {
      const email = "stale-token@example.com"
      const token = await registerIdentity({ api, email })

      const first = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
      })
      const second = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
      })

      expect(second.data.company.id).toBe(first.data.company.id)
      expect(await companyCount()).toBe(1)
      expect(await employeeCount()).toBe(1)
      expect(await customersWithEmail(email)).toHaveLength(1)
    })

    it("locks the currency to the country", async () => {
      const email = "canada@example.com"
      const token = await registerIdentity({ api, email })

      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: {
          company: {
            country: "ca",
            state: "BC",
            zip: "V6B 1A1",
            ca_gst_hst_number: "123456789RT0001",
          },
        },
      })
      expect(res.data.company.currency_code).toBe("cad")
      expect(res.data.company.country).toBe("ca")
    })
  },
})
