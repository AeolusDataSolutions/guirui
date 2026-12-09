import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant, type Applicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  placeOrderThrough,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../../utils/wholesale-world"
import { Modules } from "@medusajs/framework/utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { APPROVAL_MODULE } from "../../../src/modules/approval"
import {
  ApprovalStatusType,
  ApprovalType,
} from "../../../src/types/approval"

jest.setTimeout(120 * 1000)

const NOT_APPROVED = "Your wholesale account is not approved."
const SIGN_IN = "Sign in to order from the wholesale site."

const refused = (message: string) => ({
  response: { status: 400, data: { message } },
})

// Auth budget (about 20 requests per 15 minutes per spec file): two buyers at
// two requests each. Retail checkout lives in retail-checkout.spec.ts.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let pending: Applicant
    let approved: Applicant

    const addItem = (cartId: string, headers, variantId: string) =>
      api.post(
        `/store/carts/${cartId}/line-items`,
        { variant_id: variantId, quantity: 1 },
        headers,
      )

    const wholesaleCart = (buyer: Applicant) =>
      createCart({
        api,
        regionId: w.regionId,
        headers: buyer.headers,
        email: buyer.email,
      })

    // The approval workflow only creates approvals for companies with approval
    // settings enabled (off in 1b), so seed one directly through the module.
    const createPendingApproval = async (cartId: string, createdBy: string) => {
      const container = getContainer()
      const approval = await container
        .resolve<any>(APPROVAL_MODULE)
        .createApprovals({
          cart_id: cartId,
          type: ApprovalType.ADMIN,
          status: ApprovalStatusType.PENDING,
          created_by: createdBy,
        })
      await container.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.CART]: { cart_id: cartId },
        [APPROVAL_MODULE]: { approval_id: approval.id },
      })
    }

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      pending = await createApplicant({
        api,
        world: w,
        email: "pending@example.com",
      })
      approved = await createApplicant({
        api,
        world: w,
        email: "approved@example.com",
      })
      await api.post(
        `/admin/companies/${approved.companyId}/approve`,
        {},
        adminHeaders,
      )
    })

    it("refuses add to cart for a pending company", async () => {
      const cart = await wholesaleCart(pending)
      await expect(
        addItem(cart.id, pending.headers, w.wholesale.variantId),
      ).rejects.toMatchObject(refused(NOT_APPROVED))
    })

    it("refuses a bulk add for a pending company", async () => {
      const cart = await wholesaleCart(pending)
      await expect(
        api.post(
          `/store/carts/${cart.id}/line-items/bulk`,
          { line_items: [{ variant_id: w.wholesale.variantId, quantity: 1 }] },
          pending.headers,
        ),
      ).rejects.toMatchObject(refused(NOT_APPROVED))
    })

    it("refuses add to cart for a signed-out visitor on the wholesale channel", async () => {
      const cart = (
        await api.post(
          "/store/carts",
          { region_id: w.regionId },
          w.wholesale.headers,
        )
      ).data.cart
      await expect(
        addItem(cart.id, w.wholesale.headers, w.wholesale.variantId),
      ).rejects.toMatchObject(refused(SIGN_IN))
    })

    it("refuses applying a promo code to a pending company's wholesale cart", async () => {
      const cart = await wholesaleCart(pending)
      await expect(
        api.post(
          `/store/carts/${cart.id}`,
          { promo_codes: ["ANYCODE"] },
          pending.headers,
        ),
      ).rejects.toMatchObject(refused(NOT_APPROVED))
    })

    it("leaves retail carts unaffected for the same customer", async () => {
      // Same bearer token as the pending buyer, but the retail key and variant.
      const retailHeaders = {
        headers: {
          ...w.retail.headers.headers,
          Authorization: pending.headers.headers.Authorization,
        },
      }
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: retailHeaders,
        email: pending.email,
      })
      const res = await addItem(cart.id, retailHeaders, w.retail.variantId)
      expect(res.status).toBe(200)
      expect(res.data.cart.items).toHaveLength(1)
    })

    it("lets an approved company add to cart and complete a cart", async () => {
      const order = await placeOrderThrough({
        api,
        regionId: w.regionId,
        headers: approved.headers,
        email: approved.email,
        variantId: w.wholesale.variantId,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      expect(order.id).toBeTruthy()
    })

    it("still blocks a pending cart through the starter's approval check order", async () => {
      const cart = await wholesaleCart(approved)
      await addItem(cart.id, approved.headers, w.wholesale.variantId)
      await createPendingApproval(cart.id, approved.customerId)

      await expect(
        addItem(cart.id, approved.headers, w.wholesale.variantId),
      ).rejects.toMatchObject(refused("Cart is pending approval"))

      await prepareCartForCompletion({
        api,
        headers: approved.headers,
        cartId: cart.id,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      await expect(
        api.post(`/store/carts/${cart.id}/complete`, {}, approved.headers),
      ).rejects.toMatchObject(refused("Cart is pending approval"))
    })

    it("refuses to complete a cart whose company was suspended after items were added", async () => {
      const cart = await wholesaleCart(approved)
      await addItem(cart.id, approved.headers, w.wholesale.variantId)
      await prepareCartForCompletion({
        api,
        headers: approved.headers,
        cartId: cart.id,
        shippingOptionId: w.wholesale.shippingOptionId,
      })

      await api.post(
        `/admin/companies/${approved.companyId}/suspend`,
        { reason: "Chargeback dispute" },
        adminHeaders,
      )

      await expect(
        api.post(`/store/carts/${cart.id}/complete`, {}, approved.headers),
      ).rejects.toMatchObject(refused(NOT_APPROVED))
    })

    it("isolates carts between retail and wholesale publishable keys", async () => {
      const wCart = await wholesaleCart(approved)
      const rCart = await createCart({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: "retail-buyer@example.com",
      })

      await expect(
        api.get(`/store/carts/${wCart.id}`, w.retail.headers),
      ).rejects.toMatchObject({ response: { status: 404 } })

      await expect(
        api.get(`/store/carts/${rCart.id}`, approved.headers),
      ).rejects.toMatchObject({ response: { status: 404 } })

      await expect(
        addItem(rCart.id, approved.headers, w.wholesale.variantId),
      ).rejects.toMatchObject({ response: { status: 404 } })
    })

    it("refuses cross-channel products added to a cart", async () => {
      const wCart = await wholesaleCart(approved)
      await expect(
        addItem(wCart.id, approved.headers, w.retail.variantId),
      ).rejects.toMatchObject(
        refused("This product is not available in this store."),
      )

      const rCart = await createCart({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: "retail-buyer@example.com",
      })
      await expect(
        addItem(rCart.id, w.retail.headers, w.wholesale.variantId),
      ).rejects.toMatchObject(
        refused("This product is not available in this store."),
      )
    })
  },
})
