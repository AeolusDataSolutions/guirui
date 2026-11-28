import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant, type Applicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  type WholesaleWorld,
} from "../../utils/wholesale-world"
import { COMPANY_MODULE } from "../../../src/modules/company"

jest.setTimeout(120 * 1000)

const NOT_APPROVED_QUOTE = "Only approved wholesale companies can request a quote."

const refused = (message: string | ReturnType<typeof expect.stringContaining>) => ({
  response: { status: 400, data: { message } },
})

// Auth budget (about 20 requests per 15 minutes per spec file): two buyers at
// two requests each.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let owner: Applicant
    let other: Applicant

    // The cart is filled while the company is approved (a pending company
    // cannot add to a wholesale cart), so a later status change leaves a cart
    // that exists with items in it.
    const cartWithItem = async (buyer: Applicant) => {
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
      return cart
    }

    const setCompanyStatus = (companyId: string, status: string) =>
      getContainer()
        .resolve<any>(COMPANY_MODULE)
        .updateCompanies({ id: companyId, status })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      owner = await createApplicant({ api, world: w, email: "owner@example.com" })
      other = await createApplicant({ api, world: w, email: "other@example.com" })
      for (const buyer of [owner, other]) {
        await api.post(
          `/admin/companies/${buyer.companyId}/approve`,
          {},
          adminHeaders,
        )
      }
    })

    afterEach(async () => {
      await setCompanyStatus(owner.companyId, "approved")
    })

    it("refuses a quote request from a pending company", async () => {
      const cart = await cartWithItem(owner)
      await setCompanyStatus(owner.companyId, "pending")

      await expect(
        api.post("/store/quotes", { cart_id: cart.id }, owner.headers),
      ).rejects.toMatchObject(refused(NOT_APPROVED_QUOTE))
    })

    it("refuses a quote request from a suspended company", async () => {
      const cart = await cartWithItem(owner)
      await setCompanyStatus(owner.companyId, "suspended")

      await expect(
        api.post("/store/quotes", { cart_id: cart.id }, owner.headers),
      ).rejects.toMatchObject(refused(NOT_APPROVED_QUOTE))
    })

    it("lets an approved company request a quote from a cart", async () => {
      const cart = await cartWithItem(owner)

      const res = await api.post(
        "/store/quotes",
        { cart_id: cart.id },
        owner.headers,
      )

      expect(res.status).toEqual(200)
      expect(res.data.quote.cart_id).toEqual(cart.id)
      expect(res.data.quote.status).toEqual("pending_merchant")
    })

    it("refuses to accept a quote and leaves its status unchanged", async () => {
      const cart = await cartWithItem(owner)
      const quote = (
        await api.post("/store/quotes", { cart_id: cart.id }, owner.headers)
      ).data.quote
      await api.post(`/admin/quotes/${quote.id}/send`, {}, adminHeaders)

      await expect(
        api.post(`/store/quotes/${quote.id}/accept`, {}, owner.headers),
      ).rejects.toMatchObject(refused(expect.stringContaining("not available yet")))

      const after = await api.get(`/admin/quotes/${quote.id}`, adminHeaders)
      expect(after.data.quote.status).toEqual("pending_customer")
    })

    it("keeps quote ownership enforced for a second customer", async () => {
      const cart = await cartWithItem(owner)
      const quote = (
        await api.post("/store/quotes", { cart_id: cart.id }, owner.headers)
      ).data.quote

      await expect(
        api.post("/store/quotes", { cart_id: cart.id }, other.headers),
      ).rejects.toMatchObject({ response: { status: 404 } })
      await expect(
        api.get(`/store/quotes/${quote.id}/preview`, other.headers),
      ).rejects.toMatchObject({ response: { status: 404 } })
      await expect(
        api.post(`/store/quotes/${quote.id}/accept`, {}, other.headers),
      ).rejects.toMatchObject({ response: { status: 404 } })
      await expect(
        api.post(`/store/quotes/${quote.id}/reject`, {}, other.headers),
      ).rejects.toMatchObject({ response: { status: 404 } })
    })
  },
})
