import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../../../src/email/dispatch"
import {
  resolveWholesaleInviteSecret,
  signWholesaleInvite,
} from "../../../src/utils/wholesale-invite-links"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { groupIdsOf } from "../../utils/wholesale-approval"
import {
  applyForWholesale,
  buildWholesaleWorld,
  registerBuyer,
  registerIdentity,
  WHOLESALE_PRICE,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

jest.mock("../../../src/email/dispatch", () => {
  const original = jest.requireActual("../../../src/email/dispatch")
  const send = jest.fn().mockResolvedValue(true)
  return {
    ...original,
    dispatchServiceEmail: send,
    dispatchServiceEmails: async (messages: unknown[], container: unknown) => {
      await Promise.all(messages.map((message) => send(message, container)))
    },
  }
})

const eventually = async (check: () => void, tries = 40) => {
  for (let i = 0; ; i++) {
    try {
      return check()
    } catch (error) {
      if (i >= tries) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
}

// The auth rate limiter allows 20 auth-tier requests per 15 minutes for the
// whole spec file, and the application route is in that tier. Required field
// and rollback cases live in invites-required.spec.ts.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    const spy = jest.mocked(dispatchServiceEmail)
    const sentTo = (email: string) =>
      spy.mock.calls
        .filter(([payload]) => payload.profile.email === email)
        .map(([payload]) => payload.metricName)
    const staffNotices = () =>
      spy.mock.calls.filter(
        ([payload]) =>
          payload.metricName === "Wholesale Application Internal Notice",
      ).length

    const invite = (email: string, opts: { now?: Date } = {}) =>
      signWholesaleInvite(email, {
        secret: resolveWholesaleInviteSecret(getContainer()),
        ...opts,
      })

    const lookup = async (token: string) =>
      api
        .get(`/store/wholesale/invites/${token}`, w.wholesale.headers)
        .catch((error: any) => error.response)

    const apply = (
      email: string,
      token: string,
      overrides: { company?: object; invite?: string } = {},
    ) =>
      applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides,
      })

    beforeAll(async () => {
      process.env.SMTP_ENABLED = "true"
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    afterAll(() => {
      delete process.env.SMTP_ENABLED
    })
    beforeEach(() => spy.mockClear())

    it("reads back the email of a valid invitation", async () => {
      const res = await lookup(invite("Lookup@Example.com"))

      expect(res.status).toBe(200)
      expect(res.data).toEqual({ email: "lookup@example.com" })
    })

    it("answers 410 for an expired invitation and 400 for an altered one", async () => {
      const expired = await lookup(
        invite("lookup@example.com", { now: new Date("2020-01-01") }),
      )
      expect(expired.status).toBe(410)
      expect(expired.data).toEqual({ type: "expired" })

      const invalid = await lookup("not-an-invitation")
      expect(invalid.status).toBe(400)
      expect(invalid.data).toEqual({ type: "invalid_data" })
    })

    it("approves an invited new applicant at once, ignoring email case and spaces", async () => {
      const email = "Invited.Buyer@example.com"
      const token = await registerIdentity({ api, email })
      const link = invite("  invited.buyer@EXAMPLE.com ")

      const res = await apply(email, token, { invite: link })

      expect(res.status).toBe(201)
      expect(res.data.company.status).toBe("approved")
      const admin = (
        await api.get(`/admin/companies/${res.data.company.id}`, adminHeaders)
      ).data.company
      expect(admin.approved_by).toBe("invite")

      const login = await api.post("/auth/customer/emailpass", {
        email,
        password: "password",
      })
      const headers = {
        headers: {
          ...w.wholesale.headers.headers,
          Authorization: `Bearer ${login.data.token}`,
        },
      }
      const me = await api.get("/store/customers/me", headers)
      expect(
        await groupIdsOf(getContainer(), me.data.customer.id),
      ).toContain(w.wholesale.groupId)

      const { products } = (
        await api.get(
          `/store/products?region_id=${w.regionId}&fields=*variants.calculated_price`,
          headers,
        )
      ).data
      expect(products[0].variants[0].calculated_price.calculated_amount).toBe(
        WHOLESALE_PRICE,
      )

      await eventually(() => {
        expect(sentTo(email)).toEqual(["Wholesale Application Approved"])
        expect(staffNotices()).toBe(1)
      })

      // A resubmit finds the same company and approves nothing again.
      spy.mockClear()
      const again = await apply(email, login.data.token, { invite: link })
      expect(again.data.company.id).toBe(res.data.company.id)
      await new Promise((resolve) => setTimeout(resolve, 1000))
      expect(spy).not.toHaveBeenCalled()
    })

    it("leaves a signed-in customer pending when the invitation is for another email", async () => {
      const email = "someone-else@example.com"
      const { token } = await registerBuyer({
        api,
        headers: w.wholesale.headers,
        email,
      })

      const res = await apply(email, token, {
        invite: invite("invited-other@example.com"),
      })

      expect(res.status).toBe(201)
      expect(res.data.company.status).toBe("pending")
      await eventually(() => {
        expect(sentTo(email)).toEqual(["Wholesale Application Received"])
      })
    })

    it.each([
      ["expired", () => invite("expired@example.com", { now: new Date("2020-01-01") })],
      ["garbage", () => "garbage-token"],
    ])("treats an %s invitation as a normal application", async (kind, link) => {
      const email = `${kind}@example.com`
      const token = await registerIdentity({ api, email })

      // Without the business details an invitation would require.
      const res = await apply(email, token, {
        company: { address: "" },
        invite: link(),
      })

      expect(res.status).toBe(201)
      expect(res.data.company.status).toBe("pending")
    })

    it("returns an existing company unchanged", async () => {
      const email = "applied-before@example.com"
      const { token } = await registerBuyer({
        api,
        headers: w.wholesale.headers,
        email,
      })
      const first = await apply(email, token)

      const second = await apply(email, token, { invite: invite(email) })

      expect(second.data.company.id).toBe(first.data.company.id)
      expect(second.data.company.status).toBe("pending")
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "companies",
        fields: ["id", "status"],
        filters: { id: first.data.company.id },
      })
      expect(data[0].status).toBe("pending")
    })
  },
})
