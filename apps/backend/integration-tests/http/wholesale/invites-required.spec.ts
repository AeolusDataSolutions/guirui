import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  resolveWholesaleInviteSecret,
  signWholesaleInvite,
} from "../../../src/utils/wholesale-invite-links"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import {
  applyForWholesale,
  buildWholesaleWorld,
  registerIdentity,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// Shares the 20 request auth-tier budget per spec file with invites.spec.ts by
// splitting the cases across the two files.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)

    const rowCounts = async () => ({
      companies: (
        await query().graph({ entity: "companies", fields: ["id"] })
      ).data.length,
      employees: (
        await query().graph({ entity: "employees", fields: ["id"] })
      ).data.length,
      customers: (
        await query().graph({ entity: "customer", fields: ["id"] })
      ).data.length,
    })

    const applyInvited = (
      email: string,
      token: string,
      overrides: { customer?: object; company?: object } = {},
    ) =>
      applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: {
          ...overrides,
          invite: signWholesaleInvite(email, {
            secret: resolveWholesaleInviteSecret(getContainer()),
          }),
        },
      })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("rejects an invited application missing a required field and creates nothing", async () => {
      const email = "incomplete@example.com"
      const token = await registerIdentity({ api, email })
      const before = await rowCounts()

      for (const field of ["name", "address", "city", "state", "zip"]) {
        const res = await applyInvited(email, token, {
          company: { [field]: " " },
        }).catch((error: any) => error.response)
        expect([field, res.status]).toEqual([field, 400])
      }

      expect(await rowCounts()).toEqual(before)
    })

    it("approves an invited application with no phone at all", async () => {
      const email = "no-phone@example.com"
      const token = await registerIdentity({ api, email })

      const res = await applyInvited(email, token, {
        customer: { phone: "" },
        company: { phone: "" },
      })

      expect(res.status).toBe(201)
      expect(res.data.company).toMatchObject({ status: "approved", phone: null })
    })

    it("accepts the contact phone as the business phone", async () => {
      const email = "contact-phone@example.com"
      const token = await registerIdentity({ api, email })

      const res = await applyInvited(email, token, { company: { phone: "" } })

      expect(res.status).toBe(201)
      expect(res.data.company).toMatchObject({
        status: "approved",
        phone: "+12065550100",
      })
    })

    it("rolls the whole application back when approval fails", async () => {
      const email = "approval-fails@example.com"
      const token = await registerIdentity({ api, email })
      const before = await rowCounts()
      await getContainer()
        .resolve(Modules.CUSTOMER)
        .deleteCustomerGroups([w.wholesale.groupId])

      const res = await applyInvited(email, token).catch(
        (error: any) => error.response,
      )

      expect(res.status).toBe(404)
      expect(await rowCounts()).toEqual(before)
    })
  },
})
