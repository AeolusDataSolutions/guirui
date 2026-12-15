import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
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

// A separate file, because the auth rate limiter counts per spec file.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const applyAs = async (email: string, invite: string) => {
      const token = await registerIdentity({ api, email })
      return applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { invite },
      })
    }

    const signFor = (email: string) =>
      signWholesaleInvite(email, {
        secret: resolveWholesaleInviteSecret(getContainer()),
      })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    // Sign-up treats each spelling of an address as its own account, so an
    // invitation must not approve the same mailbox twice.
    it("approves only the first company for an address in any casing", async () => {
      // The underscore guards against it being read as a wildcard.
      const invite = signFor("used_once@example.com")

      const first = await applyAs("Used_Once@example.com", invite)
      const second = await applyAs("used_once@example.com", invite)

      expect(first.data.company.status).toBe("approved")
      expect(second.status).toBe(201)
      expect(second.data.company.status).toBe("pending")
    })

    it("is not blocked by a different address that only looks alike", async () => {
      await applyAs("usedxtwice@example.com", signFor("usedxtwice@example.com"))

      const res = await applyAs(
        "used_twice@example.com",
        signFor("used_twice@example.com"),
      )

      expect(res.data.company.status).toBe("approved")
    })
  },
})
