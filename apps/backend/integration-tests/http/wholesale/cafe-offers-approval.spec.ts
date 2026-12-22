import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { CAFE_OFFER_MODULE } from "../../../src/modules/cafe-offer"
import type CafeOfferModuleService from "../../../src/modules/cafe-offer/service"
import { cafeOfferExpiry, generateCafeOfferToken } from "../../../src/utils/cafe-offer"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import {
  applyForWholesale,
  buildWholesaleWorld,
  registerIdentity,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// Who a café offer link may approve (LEON-557). Kept apart from
// cafe-offers.spec.ts, which uses up most of the auth rate limit on its own.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const offers = () => getContainer().resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)

    const createOffer = (externalId: string, days = 60) =>
      offers().createCafeOffers({
        token: generateCafeOfferToken(),
        external_id: externalId,
        country: "us",
        business_name: "Elm Cafe",
        email: `hello@${externalId}.example.com`,
        expires_at: cafeOfferExpiry(new Date(), days),
      })

    const offerById = async (id: string) =>
      (await offers().listCafeOffers({ id }))[0]

    const apply = (token: string, email: string, offer: string) =>
      applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { offer },
      })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("approves only one of two different addresses applying at once", async () => {
      const offer = await createOffer("crm-race")
      const emails = ["race-one@example.com", "race-two@example.com"]
      const tokens: string[] = []
      for (const email of emails) tokens.push(await registerIdentity({ api, email }))

      const results = await Promise.all(
        emails.map((email, i) => apply(tokens[i]!, email, offer.token)),
      )

      expect(results.map((res) => res.status)).toEqual([201, 201])
      const companies = results.map((res) => res.data.company)
      expect(companies.map((company) => company.status).sort()).toEqual(["approved", "pending"])
      const approved = companies.find((company) => company.status === "approved")
      expect((await offerById(offer.id)).company_id).toBe(approved.id)
    })

    it("never approves through an expired link", async () => {
      const offer = await createOffer("crm-expired", -1)
      const email = "too-late@example.com"
      const token = await registerIdentity({ api, email })

      const res = await apply(token, email, offer.token)

      expect(res.data.company.status).toBe("pending")
      expect((await offerById(offer.id)).company_id).toBeNull()
    })

    it("leaves an existing company as it is, and doesn't approve its address again", async () => {
      const offer = await createOffer("crm-known")
      const existing = await createApplicant({ api, world: w, email: "known@example.com" })

      const again = await apply(existing.token, existing.email, offer.token)

      expect(again.data.company).toMatchObject({ id: existing.companyId, status: "pending" })
      expect((await offerById(offer.id)).company_id).toBeNull()

      // Sign-up treats another casing as another account.
      const casing = "Known@example.com"
      const token = await registerIdentity({ api, email: casing })
      const res = await apply(token, casing, offer.token)
      expect(res.data.company.id).not.toBe(existing.companyId)
      expect(res.data.company.status).toBe("pending")
    })
  },
})
