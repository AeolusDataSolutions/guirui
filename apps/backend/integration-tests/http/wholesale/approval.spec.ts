import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { APPROVAL_MODULE } from "../../../src/modules/approval"
import { COMPANY_MODULE } from "../../../src/modules/company"
import type { IApprovalModuleService } from "../../../src/types"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant, groupIdsOf } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  createCart,
  registerBuyer,
  WHOLESALE_PRICE,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// Transition and event cases live in approval-transitions.spec.ts to stay
// inside the auth rate limit per file.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let adminUserId: string

    const productsUrl = () =>
      `/store/products?region_id=${w.regionId}&fields=*variants.calculated_price`

    const calculatedPrice = async (headers) =>
      (await api.get(productsUrl(), headers)).data.products[0].variants[0]
        .calculated_price

    beforeAll(async () => {
      const container = getContainer()
      const { user } = await createAdminUser(adminHeaders, container)
      adminUserId = user.id
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("approve sets status, approved_by and approved_at and adds the customer to the Wholesale – approved group", async () => {
      const buyer = await createApplicant({
        api,
        world: w,
        email: "approve@example.com",
      })
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([])

      const res = await api.post(
        `/admin/companies/${buyer.companyId}/approve`,
        { tax_exempt: true, notes: "Verified by phone" },
        adminHeaders,
      )
      expect(res.status).toBe(200)
      expect(res.data.company).toMatchObject({
        id: buyer.companyId,
        status: "approved",
        approved_by: adminUserId,
        tax_exempt: true,
        notes: "Verified by phone",
      })
      expect(res.data.company.approved_at).toBeTruthy()
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([
        w.wholesale.groupId,
      ])
    })

    it("shows the wholesale price only to an approved buyer", async () => {
      const anonymous = await api.get(productsUrl(), w.wholesale.headers)
      expect(anonymous.data.products).toHaveLength(1)
      expect(
        anonymous.data.products[0].variants[0].calculated_price,
      ).toMatchObject({ calculated_amount: 100, original_amount: 100 })
      expect(JSON.stringify(anonymous.data)).not.toContain("73.17")

      const buyer = await createApplicant({
        api,
        world: w,
        email: "price@example.com",
      })
      const pending = await api.get(productsUrl(), buyer.headers)
      expect(
        pending.data.products[0].variants[0].calculated_price,
      ).toMatchObject({ calculated_amount: 100, original_amount: 100 })
      expect(JSON.stringify(pending.data)).not.toContain("73.17")

      await api.post(
        `/admin/companies/${buyer.companyId}/approve`,
        {},
        adminHeaders,
      )
      expect(await calculatedPrice(buyer.headers)).toMatchObject({
        calculated_amount: WHOLESALE_PRICE,
        original_amount: 100,
      })
    })

    it("never leaks the wholesale amount to anonymous callers through extra fields", async () => {
      const variations = [
        "*variants.prices",
        "*variants.price_set",
        "+variants.calculated_price",
        "variants.prices.*",
        "variants.price_set.prices.*",
        "*variants.calculated_price,*variants.prices,*variants.price_set",
      ]
      for (const fields of variations) {
        const res = await api
          .get(
            `/store/products?region_id=${w.regionId}&fields=${encodeURIComponent(fields)}`,
            w.wholesale.headers,
          )
          .catch((error) => error.response)
        if (res.status === 200) {
          expect(JSON.stringify(res.data)).not.toContain("73.17")
        } else {
          expect(res.status).toBe(400)
        }
      }
    })

    it("suspend removes the group membership and reinstate restores it", async () => {
      const buyer = await createApplicant({
        api,
        world: w,
        email: "suspend@example.com",
      })
      await api.post(
        `/admin/companies/${buyer.companyId}/approve`,
        {},
        adminHeaders,
      )

      const suspended = await api.post(
        `/admin/companies/${buyer.companyId}/suspend`,
        { reason: "Chargeback dispute" },
        adminHeaders,
      )
      expect(suspended.data.company.status).toBe("suspended")
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([])
      expect(await calculatedPrice(buyer.headers)).toMatchObject({
        calculated_amount: 100,
      })

      const reinstated = await api.post(
        `/admin/companies/${buyer.companyId}/reinstate`,
        {},
        adminHeaders,
      )
      expect(reinstated.data.company.status).toBe("approved")
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([
        w.wholesale.groupId,
      ])
      expect(await calculatedPrice(buyer.headers)).toMatchObject({
        calculated_amount: WHOLESALE_PRICE,
      })
    })

    it("rejects cart approval creation by another customer and creates no approval", async () => {
      const owner = await createApplicant({
        api,
        world: w,
        email: "approval-owner@example.com",
      })
      const other = await registerBuyer({
        api,
        headers: w.wholesale.headers,
        email: "approval-other@example.com",
      })
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: owner.headers,
        email: owner.email,
      })
      expect(cart.customer.id).toBe(owner.customerId)

      const container = getContainer()
      await container.resolve(ContainerRegistrationKeys.LINK).create({
        [COMPANY_MODULE]: { company_id: owner.companyId },
        [Modules.CART]: { cart_id: cart.id },
      })
      const approvals = container.resolve<IApprovalModuleService>(APPROVAL_MODULE)
      const [settings] = await approvals.listApprovalSettings({
        company_id: owner.companyId,
      })
      await approvals.updateApprovalSettings({
        id: settings.id,
        requires_admin_approval: true,
      })

      const path = `/store/carts/${cart.id}/approvals`
      await expect(
        api.post(path, {}, {
          headers: {
            ...w.wholesale.headers.headers,
            Authorization: `Bearer ${other.token}`,
          },
        }),
      ).rejects.toMatchObject({ response: { status: 404 } })
      expect(await approvals.listApprovals({ cart_id: cart.id })).toEqual([])

      const submitted = await api.post(path, {}, owner.headers)
      expect(submitted.status).toBe(200)
      expect(submitted.data.approvals).toHaveLength(1)
    })
  },
})
