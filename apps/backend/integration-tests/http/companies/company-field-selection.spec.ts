import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { COMPANY_MODULE } from "../../../src/modules/company"
import { buildRunCart } from "../../../src/utils/standing-order/run-cart"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant, type Applicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(180 * 1000)

const INTERNAL_COLUMNS = [
  "notes",
  "approved_by",
  "approved_at",
  "us_ein",
  "ca_gst_hst_number",
  "resale_certificate_file_id",
  "website_or_social",
  "expected_monthly_volume",
]

const fieldsQuery = (fields: string) => `fields=${encodeURIComponent(fields)}`

/** Every object key found anywhere in a response body. */
const keysIn = (value: unknown): Set<string> => {
  const keys = new Set<string>()
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") {
      return
    }
    for (const [key, child] of Object.entries(node)) {
      keys.add(key)
      walk(child)
    }
  }
  walk(value)
  return keys
}

const expectWithout = (body: unknown, names: string[]) => {
  const keys = keysIn(body)
  expect(names.filter((name) => keys.has(name))).toEqual([])
}

// Auth budget (about 20 requests per 15 minutes per spec file): two buyers at
// two requests each.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let buyer: Applicant
    let other: Applicant
    let employeeId: string

    const linkedCompanyId = async (cartId: string) => {
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const {
        data: [cart],
      } = await query.graph({
        entity: "cart",
        fields: ["id", "company.id"],
        filters: { id: cartId },
      })
      return (cart as { company?: { id: string } }).company?.id ?? null
    }

    const createCartFor = async (
      headers: { headers: Record<string, string> },
      companyId: string,
    ) =>
      (
        await api.post(
          "/store/carts",
          { region_id: w.regionId, metadata: { company_id: companyId } },
          headers,
        )
      ).data.cart

    const createQuote = async () => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: buyer.headers,
        email: buyer.email,
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.wholesale.variantId, quantity: 1 },
        buyer.headers,
      )
      return (
        await api.post("/store/quotes", { cart_id: cart.id }, buyer.headers)
      ).data.quote
    }

    const getCompany = async (fields: string) =>
      (
        await api.get(
          `/store/companies/${buyer.companyId}?${fieldsQuery(fields)}`,
          buyer.headers,
        )
      ).data.company

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      buyer = await createApplicant({ api, world: w, email: "buyer@example.com" })
      other = await createApplicant({ api, world: w, email: "other@example.com" })
      for (const { companyId } of [buyer, other]) {
        await api.post(
          `/admin/companies/${companyId}/approve`,
          {},
          adminHeaders,
        )
      }
      await container.resolve<any>(COMPANY_MODULE).updateCompanies({
        id: buyer.companyId,
        notes: "Staff note",
        us_ein: "12-3456789",
      })
      employeeId = (
        await api.get(
          `/store/companies/${buyer.companyId}/employees`,
          buyer.headers,
        )
      ).data.employees[0].id
    })

    describe("company responses", () => {
      const BEYOND = [
        "carts.id",
        "*carts",
        "employees.company",
        "*employees.company",
        "employees.customer.orders",
        "*employees.customer.groups",
      ].join(",")

      beforeEach(async () => {
        await createCartFor(buyer.headers, buyer.companyId)
      })

      it("drops nested paths that are not supported", async () => {
        const company = await getCompany(`id,name,${BEYOND}`)

        expect(company).toMatchObject({ id: buyer.companyId, name: "Test Cafe" })
        expectWithout(company, ["carts", "company", "orders", "groups"])
      })

      it("drops internal company columns", async () => {
        const company = await getCompany(
          INTERNAL_COLUMNS.map((column) => `+${column}`).join(","),
        )

        expect(company).toMatchObject({ id: buyer.companyId, status: "approved" })
        expectWithout(company, INTERNAL_COLUMNS)
      })

      it("returns only the customer record for a plain relation name", async () => {
        const company = await getCompany("id,employees.customer")

        expectWithout(company, [
          ...INTERNAL_COLUMNS,
          "company",
          "carts",
          "orders",
          "groups",
          "addresses",
        ])
      })

      it("returns the data the portal asks for on the company page", async () => {
        const company = await getCompany(
          "+spending_limit_reset_frequency,*employees.customer,*approval_settings",
        )

        expect(company).toHaveProperty("spending_limit_reset_frequency")
        expect(company.employees[0].customer.email).toEqual(buyer.email)
        expect(company.approval_settings).toHaveProperty(
          "requires_admin_approval",
        )
        expectWithout(company, INTERNAL_COLUMNS)
      })

      it.each([
        "id,name,country,currency_code,status,tax_exempt",
        "id,name,address,city,state,zip,country,phone",
      ])("returns the columns in %s", async (fields) => {
        const company = await getCompany(fields)

        for (const column of fields.split(",")) {
          expect(company).toHaveProperty(column)
        }
      })

      it("returns only supported fields after an update", async () => {
        const { data } = await api.post(
          `/store/companies/${buyer.companyId}?${fieldsQuery("id,name,notes,carts.id")}`,
          { name: "Test Cafe" },
          buyer.headers,
        )

        expect(data.company).toMatchObject({ name: "Test Cafe" })
        expectWithout(data.company, ["notes", "carts"])
      })
    })

    describe("employee responses", () => {
      const requested = [
        "+customer.orders",
        "+customer.groups.id",
        "+company.notes",
        "+company.us_ein",
        "+company.carts.id",
      ].join(",")

      it("drops unsupported paths from the list and the single record", async () => {
        const base = `/store/companies/${buyer.companyId}/employees`
        const list = await api.get(
          `${base}?${fieldsQuery(requested)}`,
          buyer.headers,
        )
        const one = await api.get(
          `${base}/${employeeId}?${fieldsQuery(requested)}`,
          buyer.headers,
        )

        for (const employee of [list.data.employees[0], one.data.employee]) {
          expect(employee.customer.email).toEqual(buyer.email)
          expect(employee.company.id).toEqual(buyer.companyId)
          expectWithout(employee, [
            "orders",
            "groups",
            "notes",
            "us_ein",
            "carts",
          ])
        }
      })
    })

    describe("quote responses", () => {
      let quoteId: string

      beforeEach(async () => {
        quoteId = (await createQuote()).id
      })

      // The preview reads the draft order, so it is always selected here.
      const requested = [
        "id",
        "draft_order.id",
        "customer.orders.id",
        "*customer.groups",
        "customer.employee.company",
        "customer.employee.company.notes",
        "cart.company.id",
        "cart.customer.email",
      ].join(",")

      it.each([
        ["the list", () => "/store/quotes"],
        ["one quote", () => `/store/quotes/${quoteId}`],
        ["the preview", () => `/store/quotes/${quoteId}/preview`],
      ])("drops unsupported paths from %s", async (_name, path) => {
        const res = await api.get(
          `${path()}?${fieldsQuery(requested)}`,
          buyer.headers,
        )

        expect(res.status).toEqual(200)
        // The preview's order_preview is the draft order itself, not a selection.
        const { order_preview: _preview, ...quote } = res.data.quote ?? {}
        expectWithout(res.data.quote ? quote : res.data, [
          "orders",
          "groups",
          "company",
          "notes",
          "email",
        ])
      })

      it("returns only the customer record for a plain relation name", async () => {
        const { data } = await api.get(
          `/store/quotes/${quoteId}?${fieldsQuery("id,customer")}`,
          buyer.headers,
        )

        expectWithout(data, ["employee", "orders", "groups", "company"])
      })

      it("returns the data the portal asks for", async () => {
        await createQuote()

        const list = await api.get(
          "/store/quotes?order=-created_at",
          buyer.headers,
        )
        const one = await api.get(`/store/quotes/${quoteId}`, buyer.headers)
        const preview = await api.get(
          `/store/quotes/${quoteId}/preview`,
          buyer.headers,
        )

        expect(list.data.quotes.length).toBeGreaterThan(1)
        expect(list.data.quotes.at(-1).id).toEqual(quoteId)
        for (const quote of [one.data.quote, preview.data.quote]) {
          expect(quote.customer.email).toEqual(buyer.email)
          expect(quote.customer.employee.company.id).toEqual(buyer.companyId)
          expect(quote.draft_order.items).toHaveLength(1)
          expectWithout(quote.customer.employee.company, INTERNAL_COLUMNS)
        }
        expect(preview.data.quote.order_preview.items).toHaveLength(1)
      })

      it("rejects an order that is not supported", async () => {
        await expect(
          api.get("/store/quotes?order=customer.email", buyer.headers),
        ).rejects.toMatchObject({ response: { status: 400 } })
      })
    })

    describe("approval responses", () => {
      beforeEach(async () => {
        await api.post(
          `/store/companies/${buyer.companyId}/approval-settings`,
          { requires_admin_approval: true },
          buyer.headers,
        )
        const cart = await createCartFor(buyer.headers, buyer.companyId)
        await api.post(
          `/store/carts/${cart.id}/line-items`,
          { variant_id: w.wholesale.variantId, quantity: 1 },
          buyer.headers,
        )
        await api.post(`/store/carts/${cart.id}/approvals`, {}, buyer.headers)
      })

      it("drops nested paths that are not supported", async () => {
        const res = await api.get(
          `/store/approvals?${fieldsQuery("id,cart.region.countries,cart.company.notes")}`,
          buyer.headers,
        )

        expect(res.status).toEqual(200)
        expect(res.data.carts_with_approvals).toHaveLength(1)
        expectWithout(res.data, ["countries", "notes", "us_ein"])
      })

      it("returns the list in the order the portal asks for", async () => {
        const res = await api.get(
          "/store/approvals?status=pending&offset=0&limit=100&order=-updated_at",
          buyer.headers,
        )

        expect(res.status).toEqual(200)
        expect(res.data.carts_with_approvals).toHaveLength(1)
      })

      it("rejects an order that is not supported", async () => {
        await expect(
          api.get("/store/approvals?order=cart.id", buyer.headers),
        ).rejects.toMatchObject({ response: { status: 400 } })
      })
    })

    describe("cart responses", () => {
      it("drops unsupported paths after adding items in bulk", async () => {
        const cart = await createCartFor(buyer.headers, buyer.companyId)
        const requested = [
          "id",
          "company.id",
          "company.notes",
          "company.carts.id",
          "customer.orders.id",
        ].join(",")

        const { data } = await api.post(
          `/store/carts/${cart.id}/line-items/bulk?${fieldsQuery(requested)}`,
          {
            line_items: [{ variant_id: w.wholesale.variantId, quantity: 1 }],
          },
          buyer.headers,
        )

        expect(data.cart.company.id).toEqual(buyer.companyId)
        expectWithout(data.cart, ["notes", "carts", "orders"])
      })
    })

    describe("linking a new cart to a company", () => {
      it("links the buyer's own company", async () => {
        const cart = await createCartFor(buyer.headers, buyer.companyId)

        expect(await linkedCompanyId(cart.id)).toEqual(buyer.companyId)
      })

      it("creates the cart without a link for another company", async () => {
        const cart = await createCartFor(buyer.headers, other.companyId)

        expect(cart.id).toEqual(expect.any(String))
        expect(await linkedCompanyId(cart.id)).toBeNull()
      })

      it("creates a guest cart without a link", async () => {
        const cart = await createCartFor(w.wholesale.headers, buyer.companyId)

        expect(cart.id).toEqual(expect.any(String))
        expect(await linkedCompanyId(cart.id)).toBeNull()
      })

      it("links a standing order run cart to the buyer's company", async () => {
        const cart = await buildRunCart(getContainer(), {
          customerId: buyer.customerId,
          regionId: w.regionId,
          currencyCode: "usd",
          shippingAddress: {
            first_name: "Ada",
            last_name: "Buyer",
            address_1: "1 Main St",
            city: "Seattle",
            province: "WA",
            postal_code: "98101",
            country_code: "us",
          },
          lines: [
            { variant_id: w.wholesale.variantId, quantity: 1, unit: 50 },
          ],
          metadata: { company_id: buyer.companyId },
        })

        expect(await linkedCompanyId(cart.id)).toEqual(buyer.companyId)
        await getContainer().resolve(Modules.CART).deleteCarts([cart.id])
      })
    })
  },
})
