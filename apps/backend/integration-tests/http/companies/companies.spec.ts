import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  adminHeaders,
  createAdminUser,
  createStoreUser,
} from "../../utils/admin"
import { createCompanyForCustomer } from "../../utils/company"
import { generatePublishableKey, generateStoreHeaders } from "../../utils/store"

jest.setTimeout(60 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let storeHeaders, customer, company

    // Each createStoreUser makes two /auth calls, and the auth rate limiter
    // (20 per window, per spec file) is shared by every test in this file, so
    // keep the number of tests times two plus extra users under 20.
    const headersFor = (token: string) => ({
      headers: { ...storeHeaders.headers, Authorization: `Bearer ${token}` },
    })

    beforeEach(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      const publishableKey = await generatePublishableKey(container)
      storeHeaders = generateStoreHeaders({ publishableKey })
      const res = await createStoreUser({ api, storeHeaders })
      customer = res.customer
      storeHeaders = headersFor(res.token)
      company = await createCompanyForCustomer({
        container,
        customerId: customer.id,
        data: { name: "Test Company", email: "test@company.com" },
      })
    })

    it("denies access to a company outside the customer's membership", async () => {
      const container = getContainer()
      const { customer: otherCustomer, token } = await createStoreUser({
        api,
        storeHeaders,
        email: "other@example.com",
      })
      const otherHeaders = headersFor(token)
      const otherCompany = await createCompanyForCustomer({
        container,
        customerId: otherCustomer.id,
        data: { name: "Other company", email: "other@example.com" },
      })

      const {
        data: { employees },
      } = await api.get(
        `/store/companies/${company.id}/employees`,
        storeHeaders,
      )
      expect(employees).toEqual([
        expect.objectContaining({ id: expect.any(String), is_admin: true }),
      ])

      await expect(
        api.get(`/store/companies/${company.id}`, otherHeaders),
      ).rejects.toMatchObject({ response: { status: 403 } })

      await expect(
        api.post(
          `/store/companies/${company.id}`,
          { name: "Unauthorised update" },
          otherHeaders,
        ),
      ).rejects.toMatchObject({ response: { status: 403 } })

      await expect(
        api.get(
          `/store/companies/${otherCompany.id}/employees/${employees[0].id}`,
          otherHeaders,
        ),
      ).rejects.toMatchObject({ response: { status: 404 } })

      const ownedCompany = await api.get(
        `/store/companies/${company.id}`,
        storeHeaders,
      )
      expect(ownedCompany.status).toEqual(200)
    })

    describe("GET /store/companies/:id", () => {
      it("successfully retrieves a company", async () => {
        const response = await api.get(
          `/store/companies/${company.id}`,
          storeHeaders,
        )

        expect(response.data.company).toMatchObject({
          id: company.id,
          name: "Test Company",
          email: "test@company.com",
          phone: "1234567890",
          address: "123 Test St",
          city: "Test City",
          state: "Test State",
          zip: "12345",
          country: "Test Country",
          logo_url: "http://test.com/logo.png",
          currency_code: "USD",
        })
      })

      it("refuses a company the customer does not belong to", async () => {
        const response = await api
          .get(`/store/companies/does-not-exist`, storeHeaders)
          .catch((e) => e)

        expect(response.response.status).toEqual(403)
      })
    })

    describe("GET /store/companies/:id/employees", () => {
      it("lists the founder as the company admin", async () => {
        const response = await api.get(
          `/store/companies/${company.id}/employees`,
          storeHeaders,
        )

        expect(response.data.employees).toEqual([
          expect.objectContaining({
            company_id: company.id,
            is_admin: true,
            customer: expect.objectContaining({ id: customer.id }),
          }),
        ])
        expect(response.data.count).toEqual(1)
      })
    })

    describe("GET /admin/companies/:id/employees", () => {
      it("lists the employees of one company", async () => {
        const response = await api.get(
          `/admin/companies/${company.id}/employees`,
          adminHeaders,
        )

        expect(response.data.employees).toEqual([
          expect.objectContaining({ company_id: company.id, is_admin: true }),
        ])
      })
    })

    describe("POST /store/companies/:id", () => {
      it("successfully updates a company", async () => {
        const response = await api.post(
          `/store/companies/${company.id}`,
          {
            name: "Updated Company",
            email: "updated@company.com",
            phone: "0987654321",
            address: "456 Updated Ave",
            city: "Updated City",
            state: "Updated State",
            zip: "54321",
            country: "Updated Country",
            logo_url: "http://updated.com/logo.png",
            spending_limit_reset_frequency: "yearly",
          },
          storeHeaders,
        )

        expect(response.data.company).toMatchObject({
          id: company.id,
          name: "Updated Company",
          email: "updated@company.com",
          phone: "0987654321",
          address: "456 Updated Ave",
          city: "Updated City",
          state: "Updated State",
          zip: "54321",
          country: "Updated Country",
          logo_url: "http://updated.com/logo.png",
        })
      })

      it("does not let a buyer change the company currency", async () => {
        await expect(
          api.post(
            `/store/companies/${company.id}`,
            { currency_code: "EUR" },
            storeHeaders,
          ),
        ).rejects.toMatchObject({ response: { status: 400 } })

        const response = await api.get(
          `/store/companies/${company.id}`,
          storeHeaders,
        )
        expect(response.data.company.currency_code).toEqual("USD")
      })

      it("refuses a company the customer does not belong to", async () => {
        const response = await api
          .post(
            `/store/companies/does-not-exist`,
            { name: "Nonexistent Company" },
            storeHeaders,
          )
          .catch((e) => e)

        expect(response.response.status).toEqual(403)
      })
    })
  },
})
