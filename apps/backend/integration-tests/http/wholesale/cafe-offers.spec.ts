import { mkdtempSync, readFileSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../../../src/email/dispatch"
import releaseWholesaleSampleBox from "../../../src/migration-scripts/release-2026-12-05-wholesale-sample-box"
import releasePaidSampleBox from "../../../src/migration-scripts/release-2026-12-19-paid-sample-box"
import { CAFE_OFFER_MODULE } from "../../../src/modules/cafe-offer"
import type CafeOfferModuleService from "../../../src/modules/cafe-offer/service"
import createCafeOffers from "../../../src/scripts/create-cafe-offers"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import { applyShippingPolicy, useLiveShippingPrices } from "../../utils/wholesale-shipping"
import {
  applyForWholesale,
  buildWholesaleWorld,
  createCart,
  prepareCartForCompletion,
  registerIdentity,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(180 * 1000)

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

const eventually = async <T>(check: () => Promise<T> | T, tries = 60): Promise<T> => {
  for (let i = 0; ; i++) {
    try {
      return await check()
    } catch (error) {
      if (i >= tries) throw error
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
}

type Headers = { headers: Record<string, string> }

// The auth rate limiter allows 20 auth-tier requests per 15 minutes for the
// whole file (register, login and application each count), so this suite
// uses three buyers.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let boxId: string
    let dir: string
    let firstRun: string[][]
    const spy = jest.mocked(dispatchServiceEmail)
    const offers = () => getContainer().resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
    const failure = (promise: Promise<any>) => promise.catch((error) => error.response)

    const cafes = [
      {
        external_id: "crm-maple",
        country: "us",
        business_name: "Maple Leaf Cafe",
        address: "12 Pine St",
        city: "Seattle",
        state: "WA",
        zip: "98101",
        website_or_social: "https://maple.example.com",
        email: "Hello@Maple.example.com",
      },
      {
        external_id: "crm-birch",
        country: "us",
        business_name: "Birch Bakery",
        address: "40 Elm St",
        city: "Seattle",
        state: "WA",
        zip: "98102",
        email: "info@birch.example.com",
      },
      { external_id: "crm-bad", country: "gb", business_name: "Nope", email: "x@y.z" },
    ]

    const runScript = async () => {
      const file = join(dir, "cafes.json")
      writeFileSync(file, JSON.stringify(cafes))
      await createCafeOffers({ container: getContainer(), args: [file] } as any)
      const [header, ...lines] = readFileSync(`${file}.links.csv`, "utf8").trim().split("\n")
      expect(header).toBe("external_id,business_name,country,url,expires_at,status")
      return lines.map((line) => line.split(","))
    }

    const tokenOf = (url: string) => url.split("/apply/")[1]

    const loginHeaders = async (email: string): Promise<Headers> => {
      const login = await api.post("/auth/customer/emailpass", { email, password: "password" })
      return {
        headers: { ...w.wholesale.headers.headers, Authorization: `Bearer ${login.data.token}` },
      }
    }

    const sampleBoxCart = async (headers: Headers, email: string) => {
      const cart = await createCart({ api, regionId: w.regionId, headers, email })
      const { data } = await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: boxId, quantity: 1 },
        headers,
      )
      return data.cart
    }

    beforeAll(async () => {
      process.env.SMTP_ENABLED = "true"
      process.env.CAFE_OFFER_EMAIL_DELAY_MS = "0"
      dir = mkdtempSync(join(tmpdir(), "cafe-offers-"))
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      await releaseWholesaleSampleBox({ container })
      await releasePaidSampleBox({ container })

      const { data: products } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "product",
          fields: ["id", "variants.id"],
          filters: { handle: "free-sample-box" },
        })
      boxId = products[0].variants[0]!.id

      await useLiveShippingPrices({
        api,
        adminHeaders,
        container,
        shippingOptionId: w.wholesale.shippingOptionId,
        afterFreeShippingRelease: true,
      })
      await applyShippingPolicy(container)

      // Each test starts from the database as it is at the end of beforeAll.
      firstRun = await runScript()
    })

    afterAll(() => {
      delete process.env.SMTP_ENABLED
      delete process.env.CAFE_OFFER_EMAIL_DELAY_MS
    })
    beforeEach(() => spy.mockClear())

    it("makes one short link per café, skips bad rows and keeps open links on a rerun", async () => {
      const first = firstRun
      expect(first.map((cells) => [cells[0], cells[5]])).toEqual([
        ["crm-maple", "created"],
        ["crm-birch", "created"],
        ["crm-bad", "skipped: country must be us or ca"],
      ])
      for (const cells of first.slice(0, 2)) {
        expect(cells[3]).toMatch(/^http:\/\/localhost:8001\/us\/apply\/[A-Za-z0-9_-]{16}$/)
      }

      const again = await runScript()
      expect(again[0][3]).toBe(first[0][3])
      expect(again[0][5]).toBe("kept")
      expect(await offers().listCafeOffers({})).toHaveLength(2)
    })

    it("makes links through the admin route, for admins only", async () => {
      const refused = await failure(
        api.post("/admin/cafe-offers", { cafes: [cafes[0]] }, w.wholesale.headers),
      )
      expect(refused.status).toBe(401)

      const { status, data } = await api.post(
        "/admin/cafe-offers",
        {
          cafes: [
            cafes[0],
            { external_id: "crm-new", country: "ca", business_name: "Cedar Tea", email: "hi@cedar.example.com" },
            { country: "us", business_name: "", email: "x@y.co" },
          ],
          days: 30,
        },
        adminHeaders,
      )
      expect(status).toBe(201)
      expect(data.offers.map((o: any) => [o.external_id, o.status])).toEqual([
        ["crm-maple", "kept"],
        ["crm-new", "created"],
        [null, "skipped"],
      ])
      expect(data.offers[1].url).toMatch(/^http:\/\/localhost:8001\/ca\/apply\/[A-Za-z0-9_-]{16}$/)

      const listed = (await api.get("/admin/cafe-offers?external_id=crm-new", adminHeaders)).data
      expect(listed.offers).toHaveLength(1)
      expect(listed.offers[0]).toMatchObject({ status: "open", has_code: false, country: "ca" })
      expect(listed.offers[0]).not.toHaveProperty("email")
      expect(listed.offers[0]).not.toHaveProperty("token")

      expect((await failure(api.post("/admin/cafe-offers", { cafes: [] }, adminHeaders))).status).toBe(400)
    })

    it("makes links with the outreach token, which opens nothing else", async () => {
      const token = "outreach-test-token-0123456789-abcdefghij"
      const previous = process.env.CAFE_OFFER_API_TOKEN
      const bearer = (value: string) => ({ headers: { authorization: `Bearer ${value}` } })
      const body = {
        cafes: [{ external_id: "crm-spark", country: "ca", business_name: "Spark Test", email: "hi@spark.example.com" }],
      }
      try {
        delete process.env.CAFE_OFFER_API_TOKEN
        // Closed while no token is configured, even for an admin.
        expect((await failure(api.post("/outreach/cafe-offers", body, bearer(token)))).status).toBe(401)
        expect((await failure(api.post("/outreach/cafe-offers", body, adminHeaders))).status).toBe(401)

        process.env.CAFE_OFFER_API_TOKEN = token
        expect((await failure(api.post("/outreach/cafe-offers", body, bearer(`${token}x`)))).status).toBe(401)

        const { status, data } = await api.post("/outreach/cafe-offers", body, bearer(token))
        expect(status).toBe(201)
        expect(data.offers).toEqual([
          expect.objectContaining({ external_id: "crm-spark", status: "created", country: "ca" }),
        ])
        expect(data.offers[0].url).toMatch(/^http:\/\/localhost:8001\/ca\/apply\/[A-Za-z0-9_-]{16}$/)

        const listed = (await api.get("/outreach/cafe-offers?external_id=crm-spark", bearer(token))).data
        expect(listed.offers).toEqual([expect.objectContaining({ status: "open", has_code: false })])
        expect(listed.offers[0]).not.toHaveProperty("email")
        expect(listed.offers[0]).not.toHaveProperty("token")

        // The token is not an admin credential.
        expect((await failure(api.get("/admin/cafe-offers", bearer(token)))).status).toBe(401)
      } finally {
        if (previous === undefined) delete process.env.CAFE_OFFER_API_TOKEN
        else process.env.CAFE_OFFER_API_TOKEN = previous
      }
    })

    it("returns the business details for an open link but never the email", async () => {
      const [maple] = await offers().listCafeOffers({ external_id: "crm-maple" })
      const { status, data } = await api.get(
        `/store/wholesale/offers/${maple.token}`,
        w.wholesale.headers,
      )
      expect(status).toBe(200)
      expect(data).toEqual({
        offer: {
          country: "us",
          business_name: "Maple Leaf Cafe",
          address: "12 Pine St",
          city: "Seattle",
          state: "WA",
          zip: "98101",
          website_or_social: "https://maple.example.com",
        },
      })
      expect(JSON.stringify(data).toLowerCase()).not.toContain("hello@")

      expect((await failure(api.get("/store/wholesale/offers/AAAAAAAAAAAAAAAA", w.wholesale.headers))).status).toBe(404)
      expect((await failure(api.get("/store/wholesale/offers/short", w.wholesale.headers))).status).toBe(404)
    })

    it("approves the café that applies with the address we wrote to, gives it a code that applies by itself, once", async () => {
      const [maple] = await offers().listCafeOffers({ external_id: "crm-maple" })
      const email = "hello@maple.example.com"
      const token = await registerIdentity({ api, email })
      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { offer: maple.token, company: { name: "Maple Leaf Cafe" } },
      })
      expect(res.status).toBe(201)
      expect(res.data.company.status).toBe("approved")

      const claimed = await eventually(async () => {
        const [offer] = await offers().listCafeOffers({ id: maple.id })
        expect(offer.company_id).toBe(res.data.company.id)
        expect(offer.promotion_code).toMatch(/^GR-BOX-[2-9A-Z]{8}$/)
        return offer
      })

      // The used link no longer answers.
      expect((await failure(api.get(`/store/wholesale/offers/${maple.token}`, w.wholesale.headers))).status).toBe(410)

      // The separate code email goes to the applicant.
      await eventually(() => {
        const codeEmails = spy.mock.calls.filter(
          ([payload]) => payload.metricName === "Cafe Offer Sample Box Code",
        )
        expect(codeEmails).toHaveLength(1)
        expect(codeEmails[0][0].profile.email).toBe(email)
        expect(codeEmails[0][0].properties).toMatchObject({
          Code: claimed.promotion_code,
          CompanyName: "Maple Leaf Cafe",
          Currency: "usd",
        })
      })

      // The code comes off by itself; shipping is still charged.
      const headers = await loginHeaders(email)
      const cart = await sampleBoxCart(headers, email)
      expect(Number(cart.discount_total)).toBe(59)
      expect(Number(cart.item_total)).toBe(0)

      // Only one box, and only the sample box: a second box and another
      // product in the same cart are charged in full.
      const { data: wider } = await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.wholesale.variantId, quantity: 1 },
        headers,
      )
      const boxLine = wider.cart.items.find((item: any) => item.variant_id === boxId)
      await api.post(`/store/carts/${cart.id}/line-items/${boxLine.id}`, { quantity: 2 }, headers)
      const both = (await api.get(`/store/carts/${cart.id}`, headers)).data.cart
      expect(Number(both.discount_total)).toBe(59)
      const otherLine = both.items.find((item: any) => item.variant_id === w.wholesale.variantId)
      expect(Number(otherLine.discount_total ?? 0)).toBe(0)
      // Back to one box for the order.
      await api.delete(`/store/carts/${cart.id}/line-items/${otherLine.id}`, headers)
      await api.post(`/store/carts/${cart.id}/line-items/${boxLine.id}`, { quantity: 1 }, headers)

      // A second cart opened before the first order also shows the box free...
      const early = await sampleBoxCart(headers, email)
      expect(Number(early.discount_total)).toBe(59)
      const { shipping_options: options } = (
        await api.get(`/store/shipping-options?cart_id=${cart.id}`, headers)
      ).data
      const [cheapest] = [...options].sort((a, b) => a.amount - b.amount)
      expect(cheapest.amount).toBe(13.65)
      await prepareCartForCompletion({ api, headers, cartId: cart.id, shippingOptionId: cheapest.id })
      const { data: done } = await api.post(`/store/carts/${cart.id}/complete`, {}, headers)
      expect(done.type).toBe("order")
      expect(Number(done.order.total)).toBe(13.65)

      // Used once: the next box is charged.
      const next = await sampleBoxCart(headers, email)
      expect(Number(next.discount_total)).toBe(0)
      expect(Number(next.item_total)).toBe(59)

      // ...but once the first order is placed, checking that cart out can't
      // use the code again: it is either refused or charged in full.
      await prepareCartForCompletion({ api, headers, cartId: early.id, shippingOptionId: cheapest.id })
      const second = await failure(api.post(`/store/carts/${early.id}/complete`, {}, headers))
      if (second.data?.type === "order") {
        expect(Number(second.data.order.discount_total)).toBe(0)
        expect(Number(second.data.order.item_total)).toBe(59)
      } else {
        expect(second.status).toBeGreaterThanOrEqual(400)
      }
      // And the cart, refreshed, no longer shows the box free.
      const stale = (await failure(api.post(`/store/carts/${early.id}`, { email }, headers))).data?.cart
      if (stale) expect(Number(stale.discount_total)).toBe(0)
      const [promotion] = (
        await api.get(`/admin/promotions?code=${claimed.promotion_code}`, adminHeaders)
      ).data.promotions
      const used = (await api.get(`/admin/promotions/${promotion.id}?fields=used,limit`, adminHeaders)).data.promotion
      expect([Number(used.used), Number(used.limit)]).toEqual([1, 1])

      // Another approved company gets nothing, even with the code typed in.
      const other = await createApplicant({ api, world: w, email: "other-cafe@example.com" })
      await api.post(`/admin/companies/${other.companyId}/approve`, {}, adminHeaders)
      const otherCart = await sampleBoxCart(other.headers, other.email)
      expect(Number(otherCart.discount_total)).toBe(0)
      const typed = await failure(
        api.post(`/store/carts/${otherCart.id}`, { promo_codes: [claimed.promotion_code] }, other.headers),
      )
      const after = (await api.get(`/store/carts/${otherCart.id}`, other.headers)).data.cart
      expect([200, 400]).toContain(typed.status)
      expect(Number(after.discount_total)).toBe(0)
      expect(Number(after.item_total)).toBe(59)
    })

    it("approves whatever address applies through an open link, and only that company", async () => {
      const [birch] = await offers().listCafeOffers({ external_id: "crm-birch" })
      const email = "owner.personal@example.com"
      const token = await registerIdentity({ api, email })
      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { offer: birch.token, company: { name: "Birch Bakery" } },
      })
      expect(res.data.company.status).toBe("approved")

      const claimed = await eventually(async () => {
        const [offer] = await offers().listCafeOffers({ id: birch.id })
        expect(offer.company_id).toBe(res.data.company.id)
        expect(offer.promotion_code).toBeTruthy()
        return offer
      })

      // The approval email and the code email both go to the applicant, and
      // there is no "application received" email, as for an invitation.
      await eventually(() => {
        const sent = spy.mock.calls.map(([payload]) => [payload.metricName, payload.profile.email])
        expect(sent).toContainEqual(["Wholesale Application Approved", email])
        expect(sent).toContainEqual(["Cafe Offer Sample Box Code", email])
        expect(sent.map(([name]) => name)).not.toContain("Wholesale Application Received")
      })

      // A used link approves nobody else.
      const lateEmail = "late.applicant@example.com"
      const late = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token: await registerIdentity({ api, email: lateEmail }),
        email: lateEmail,
        overrides: { offer: birch.token, company: { name: "Birch Bakery" } },
      })
      expect(late.data.company.status).toBe("pending")
      const [after] = await offers().listCafeOffers({ id: birch.id })
      expect(after.company_id).toBe(res.data.company.id)
      expect(after.promotion_code).toBe(claimed.promotion_code)
    })

    it("gives the code when a company holding a claimed offer is approved by hand", async () => {
      const [birch] = await offers().listCafeOffers({ external_id: "crm-birch" })
      const applicant = await createApplicant({ api, world: w, email: "by-hand@example.com" })
      await offers().updateCafeOffers({
        id: birch.id,
        company_id: applicant.companyId,
        claimed_at: new Date(),
      })

      await api.post(`/admin/companies/${applicant.companyId}/approve`, {}, adminHeaders)

      await eventually(async () => {
        const [offer] = await offers().listCafeOffers({ id: birch.id })
        expect(offer.promotion_code).toBeTruthy()
      })
    })

  },
})
