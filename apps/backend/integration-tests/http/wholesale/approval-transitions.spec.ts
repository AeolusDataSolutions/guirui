import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant, groupIdsOf } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const act = (companyId: string, action: string, body: object = {}) =>
      api.post(`/admin/companies/${companyId}/${action}`, body, adminHeaders)

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("rejecting an approved company removes the group membership too", async () => {
      const buyer = await createApplicant({
        api,
        world: w,
        email: "reject@example.com",
      })
      await act(buyer.companyId, "approve")
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([
        w.wholesale.groupId,
      ])

      const res = await act(buyer.companyId, "reject", {
        reason: "Not a business",
      })
      expect(res.data.company).toMatchObject({
        status: "rejected",
        notes: "Not a business",
      })
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([])
    })

    it("refuses illegal transitions with 400", async () => {
      const buyer = await createApplicant({
        api,
        world: w,
        email: "illegal@example.com",
      })
      const expectRefused = (promise: Promise<unknown>) =>
        expect(promise).rejects.toMatchObject({ response: { status: 400 } })

      await expectRefused(act(buyer.companyId, "reinstate"))
      await expectRefused(act(buyer.companyId, "suspend"))

      await act(buyer.companyId, "approve")
      await expectRefused(act(buyer.companyId, "approve"))
      await expectRefused(act(buyer.companyId, "reinstate"))

      await act(buyer.companyId, "reject")
      await expectRefused(act(buyer.companyId, "suspend"))
      await expectRefused(act(buyer.companyId, "reject"))

      // A rejected company can still be approved later.
      const again = await act(buyer.companyId, "approve")
      expect(again.data.company.status).toBe("approved")
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([
        w.wholesale.groupId,
      ])

      // Unknown body fields are refused.
      await expectRefused(act(buyer.companyId, "suspend", { status: "x" }))
    })

    it("approves, suspends and rejects a company that has no employees", async () => {
      const [company] = (
        await api.post(
          "/admin/companies",
          { name: "Empty Co", email: "empty@example.com", currency_code: "usd" },
          adminHeaders,
        )
      ).data.companies
      expect(company.employees ?? []).toHaveLength(0)

      for (const [action, status] of [
        ["approve", "approved"],
        ["suspend", "suspended"],
        ["reinstate", "approved"],
        ["reject", "rejected"],
      ]) {
        const res = await act(company.id, action)
        expect(res.data.company.status).toBe(status)
      }
    })

    it("deleting a company from the admin drops its customers from the shared group", async () => {
      const buyer = await createApplicant({
        api,
        world: w,
        email: "delete@example.com",
      })
      await act(buyer.companyId, "approve")
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([
        w.wholesale.groupId,
      ])

      const res = await api.delete(
        `/admin/companies/${buyer.companyId}`,
        adminHeaders,
      )
      expect(res.data).toMatchObject({ id: buyer.companyId, deleted: true })
      expect(await groupIdsOf(getContainer(), buyer.customerId)).toEqual([])
    })

    it("emits company.approved, company.rejected, company.suspended and company.reinstated", async () => {
      const bus = getContainer().resolve(Modules.EVENT_BUS)
      const seen: { name: string; id: string }[] = []
      for (const name of [
        "company.application_submitted",
        "company.approved",
        "company.rejected",
        "company.suspended",
        "company.reinstated",
      ]) {
        bus.subscribe(name, async (event) => {
          seen.push({ name: event.name, id: (event.data as { id: string }).id })
        })
      }
      const waitFor = async (count: number) => {
        for (let i = 0; i < 50 && seen.length < count; i++) {
          await new Promise((resolve) => setTimeout(resolve, 100))
        }
      }

      const buyer = await createApplicant({
        api,
        world: w,
        email: "events@example.com",
      })
      await waitFor(1)
      await act(buyer.companyId, "approve")
      await act(buyer.companyId, "suspend")
      await act(buyer.companyId, "reinstate")
      await act(buyer.companyId, "reject")
      await waitFor(5)

      expect(seen.map((event) => event.name)).toEqual([
        "company.application_submitted",
        "company.approved",
        "company.suspended",
        "company.reinstated",
        "company.rejected",
      ])
      expect(new Set(seen.map((event) => event.id))).toEqual(
        new Set([buyer.companyId]),
      )
    })
  },
})
