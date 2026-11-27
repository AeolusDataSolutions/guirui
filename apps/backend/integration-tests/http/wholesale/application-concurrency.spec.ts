import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import {
  applyForWholesale,
  buildWholesaleWorld,
  registerBuyer,
  registerIdentity,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// Double click: two submits in flight at once must end with one company and
// one employee, and both callers must get 201 with the same company.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const count = async (entity: string) =>
      (
        await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity, fields: ["id"] })
      ).data.length

    const submitTwice = (token: string, email: string) =>
      Promise.all(
        [1, 2].map(() =>
          applyForWholesale({ api, headers: w.wholesale.headers, token, email }),
        ),
      )

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("returns the same company for two concurrent submits from a brand new applicant", async () => {
      const email = "race-new@example.com"
      const token = await registerIdentity({ api, email })

      const [a, b] = await submitTwice(token, email)

      expect([a.status, b.status]).toEqual([201, 201])
      expect(a.data.company.id).toBe(b.data.company.id)
      expect(await count("companies")).toBe(1)
      expect(await count("employees")).toBe(1)
      expect(await count("customer")).toBe(1)
    })

    it("returns the same company for two concurrent submits from a signed-in retail customer", async () => {
      const email = "race-retail@example.com"
      const { token } = await registerBuyer({
        api,
        headers: w.retail.headers,
        email,
      })

      const [a, b] = await submitTwice(token, email)

      expect([a.status, b.status]).toEqual([201, 201])
      expect(a.data.company.id).toBe(b.data.company.id)
      expect(await count("companies")).toBe(1)
      expect(await count("employees")).toBe(1)
    })
  },
})
