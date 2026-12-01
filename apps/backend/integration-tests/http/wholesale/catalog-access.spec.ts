import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  registerBuyer,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

const CATALOG_PATHS = [
  "/store/products",
  "/store/products/prod_unknown",
  "/store/product-variants",
  "/store/product-options",
  "/store/product-types",
  "/store/product-tags",
  "/store/product-categories",
  "/store/collections",
]

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let wholesaleHandle: string

    const get = (path: string, headers) =>
      api.get(path, headers).catch((error) => error.response)
    const withToken = (token: string) => ({
      headers: {
        ...w.wholesale.headers.headers,
        Authorization: `Bearer ${token}`,
      },
    })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })

      const { products } = (
        await api.get("/admin/products?fields=id,handle,*variants", adminHeaders)
      ).data
      const product = products.find(({ variants }) =>
        variants.some(({ id }) => id === w.wholesale.variantId),
      )
      wholesaleHandle = product.handle

      // Categories and collections are shared by both channels.
      await api.post(
        "/admin/product-categories",
        { name: "Matcha", handle: "matcha", is_active: true },
        adminHeaders,
      )
      const category = (
        await api.get("/admin/product-categories", adminHeaders)
      ).data.product_categories[0]
      await api.post(
        `/admin/product-categories/${category.id}/products`,
        { add: products.map(({ id }) => id) },
        adminHeaders,
      )
      const { collection } = (
        await api.post("/admin/collections", { title: "Teas" }, adminHeaders)
      ).data
      await api.post(
        `/admin/collections/${collection.id}/products`,
        { add: products.map(({ id }) => id) },
        adminHeaders,
      )
    })

    it("refuses every catalog route without a signed-in customer", async () => {
      for (const path of CATALOG_PATHS) {
        const res = await get(path, w.wholesale.headers)
        expect([path, res.status]).toEqual([path, 401])
        expect(JSON.stringify(res.data)).not.toContain(wholesaleHandle)
      }
      const search = await api
        .post("/store/search", { queries: [] }, w.wholesale.headers)
        .catch((error) => error.response)
      expect(search.status).toBe(401)
    })

    it("refuses a signed-in customer who has no wholesale company", async () => {
      const { token } = await registerBuyer({
        api,
        headers: w.wholesale.headers,
        email: "retail-only@example.com",
      })
      const res = await get("/store/products", withToken(token))
      expect(res.status).toBe(403)
    })

    it("refuses a rejected company", async () => {
      const buyer = await createApplicant({
        api,
        world: w,
        email: "rejected@example.com",
      })
      expect((await get("/store/products", buyer.headers)).status).toBe(200)

      await api.post(
        `/admin/companies/${buyer.companyId}/reject`,
        { reason: "Not a business" },
        adminHeaders,
      )
      expect((await get("/store/products", buyer.headers)).status).toBe(403)
    })

    it("keeps the retail catalog public", async () => {
      const res = await get("/store/products", w.retail.headers)
      expect(res.status).toBe(200)
      expect(res.data.products).toHaveLength(1)
      expect(JSON.stringify(res.data)).not.toContain(wholesaleHandle)
    })

    it("does not list wholesale products through shared categories or collections", async () => {
      for (const path of [
        "/store/product-categories?fields=*products,*products.variants",
        "/store/product-categories?fields=*category_children.products",
        "/store/collections?fields=*products,*products.variants",
      ]) {
        const res = await get(path, w.retail.headers)
        expect([path, res.status]).toEqual([path, 200])
        expect(JSON.stringify(res.data)).not.toContain(wholesaleHandle)
      }
    })

    it("shows anyone a short overview of the range without prices", async () => {
      const res = await get("/store/wholesale/range", w.wholesale.headers)
      expect(res.status).toBe(200)
      expect(res.data.range).toEqual([
        {
          title: wholesaleHandle,
          handle: wholesaleHandle,
          use: null,
          summary: null,
          image: null,
        },
      ])

      const retail = await get("/store/wholesale/range", w.retail.headers)
      expect(retail.data.range).toEqual([])
    })
  },
})
