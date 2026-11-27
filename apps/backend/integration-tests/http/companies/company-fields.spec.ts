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
    let buyerHeaders, customer, company

    beforeEach(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      const publishableKey = await generatePublishableKey(container)
      const storeHeaders = generateStoreHeaders({ publishableKey })
      const res = await createStoreUser({ api, storeHeaders })
      customer = res.customer
      buyerHeaders = {
        headers: { ...storeHeaders.headers, Authorization: `Bearer ${res.token}` },
      }
      company = await createCompanyForCustomer({
        container,
        customerId: customer.id,
        data: { name: "Test Company", email: "test@company.com" },
      })
    })

    it("creates companies as pending with tax_exempt false", async () => {
      expect(company).toMatchObject({
        status: "pending",
        tax_exempt: false,
        approved_at: null,
        approved_by: null,
      })
    })

    it("rejects buyer updates that touch status, tax_exempt, notes or approved_by", async () => {
      for (const body of [
        { status: "approved" },
        { tax_exempt: true },
        { notes: "x" },
        { approved_by: "usr_1" },
      ]) {
        await expect(
          api.post(`/store/companies/${company.id}`, body, buyerHeaders),
        ).rejects.toMatchObject({ response: { status: 400 } })
      }
      const { data } = await api.get(
        `/store/companies/${company.id}`,
        buyerHeaders,
      )
      expect(data.company.status).toEqual("pending")
      expect(data.company.tax_exempt).toEqual(false)
    })

    it("shows the buyer status, business_type and tax_exempt but never notes or approved_by", async () => {
      const { data } = await api.get(
        `/store/companies/${company.id}`,
        buyerHeaders,
      )
      expect(data.company).toMatchObject({ status: "pending", tax_exempt: false })
      expect(data.company).toHaveProperty("business_type")
      expect(data.company).not.toHaveProperty("notes")
      expect(data.company).not.toHaveProperty("approved_by")
    })

    it("lets an admin filter companies by status", async () => {
      const pending = await api.get("/admin/companies?status=pending", adminHeaders)
      expect(pending.data.companies.map((c) => c.id)).toContain(company.id)

      const approved = await api.get(
        "/admin/companies?status=approved",
        adminHeaders,
      )
      expect(approved.data.companies.map((c) => c.id)).not.toContain(company.id)
    })
  },
})
