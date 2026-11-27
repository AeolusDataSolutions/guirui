import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  adminHeaders,
  createAdminUser,
  createStoreUser,
} from "../../utils/admin"
import { createCompanyForCustomer } from "../../utils/company"
import { regionSeeder, salesChannelSeeder, cartSeeder } from "../../utils/seeder"
import { generatePublishableKey, generateStoreHeaders } from "../../utils/store"

jest.setTimeout(60 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let buyerHeaders, customer, company, publishableKey

    beforeEach(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      publishableKey = await generatePublishableKey(container)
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

    const INTERNAL_FIELDS = [
      "notes",
      "approved_by",
      "approved_at",
      "us_ein",
      "ca_gst_hst_number",
      "resale_certificate_file_id",
      "website_or_social",
      "expected_monthly_volume",
    ]

    const expectNoInternalFields = (companyBody) => {
      expect(companyBody).toMatchObject({ id: company.id, status: "pending" })
      for (const field of INTERNAL_FIELDS) {
        expect(companyBody).not.toHaveProperty(field)
      }
    }

    it("keeps internal company fields out of the employee responses", async () => {
      const list = await api.get(
        `/store/companies/${company.id}/employees`,
        buyerHeaders,
      )
      expect(list.data.employees).toHaveLength(1)
      expectNoInternalFields(list.data.employees[0].company)

      const one = await api.get(
        `/store/companies/${company.id}/employees/${list.data.employees[0].id}`,
        buyerHeaders,
      )
      expectNoInternalFields(one.data.employee.company)
    })

    it("keeps internal company fields out of the cart response", async () => {
      const region = await regionSeeder({ api, adminHeaders, data: {} })
      const salesChannel = await salesChannelSeeder({ api, adminHeaders, data: {} })
      await api.post(
        `/admin/api-keys/${publishableKey.id}/sales-channels`,
        { add: [salesChannel.id] },
        adminHeaders,
      )
      const cart = await cartSeeder({
        api,
        storeHeaders: buyerHeaders,
        data: {
          region_id: region.id,
          sales_channel_id: salesChannel.id,
          metadata: { company_id: company.id },
        },
      })
      // The storefront-facing allow-list must drop every internal column even
      // when a client asks for it by name or with a wildcard.
      const requested = [
        "id",
        "company.status",
        ...INTERNAL_FIELDS.map((field) => `company.${field}`),
      ].join(",")
      const { data } = await api.get(
        `/store/carts/${cart.id}?fields=${requested}`,
        buyerHeaders,
      )
      expect(data.cart.company).toMatchObject({ status: "pending" })
      for (const field of INTERNAL_FIELDS) {
        expect(data.cart.company).not.toHaveProperty(field)
      }

      const wildcard = await api.get(
        `/store/carts/${cart.id}?fields=id,company.*`,
        buyerHeaders,
      )
      for (const field of INTERNAL_FIELDS) {
        expect(wildcard.data.cart.company ?? {}).not.toHaveProperty(field)
      }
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
