import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { generatePublishableKey, generateStoreHeaders } from "../utils/store"

jest.setTimeout(120 * 1000)

// The /partners form stores an inquiry in Medusa; the team triages it in the
// admin (Admin -> Partnerships); a worker subscriber emails the staff notice
// (asserted in service-email.spec.ts).
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let storeHeaders: { headers: Record<string, string> }

    const attempt = (call: Promise<any>) =>
      call.then(
        (res) => ({ status: res.status, data: res.data }),
        (err) => {
          if (!err.response) {
            throw err
          }
          return { status: err.response.status, data: err.response.data }
        },
      )

    const body = {
      name: "Mei Lin Zhang",
      email: "Mei@Example.CA",
      organization: "Corner Run Club",
      partnership_types: ["sampling", "creator"],
      country: "CA",
      city: "Vancouver",
      website_or_social: "https://instagram.com/cornerrun",
      audience_reach: "1k-10k",
      timeline: "Spring",
      message: "Hello",
    }

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      const publishableKey = await generatePublishableKey(container)
      storeHeaders = generateStoreHeaders({ publishableKey })
    })

    it("stores an inquiry, ignores bots and lets the team triage it", async () => {
      const ok = await attempt(api.post("/store/partnership-inquiry", body, storeHeaders))
      expect(ok.status).toBe(201)
      expect(ok.data).toEqual({ received: true })

      const bot = await attempt(
        api.post(
          "/store/partnership-inquiry",
          { ...body, email: "bot@example.com", company_website: "spam.example" },
          storeHeaders,
        ),
      )
      expect(bot.status).toBe(201)
      expect(bot.data).toEqual({ received: true })

      const invalid = await attempt(
        api.post("/store/partnership-inquiry", { ...body, partnership_types: [] }, storeHeaders),
      )
      expect(invalid.status).toBe(400)

      const list = (await api.get("/admin/partnership-inquiries", adminHeaders)).data
      expect(list.count).toBe(1)
      expect(list.inquiries[0]).toMatchObject({
        name: "Mei Lin Zhang",
        email: "mei@example.ca",
        organization: "Corner Run Club",
        partnership_types: ["sampling", "creator"],
        country: "CA",
        city: "Vancouver",
        website_or_social: "https://instagram.com/cornerrun",
        audience_reach: "1k-10k",
        timeline: "Spring",
        message: "Hello",
        status: "new",
      })

      const updated = await api.post(
        `/admin/partnership-inquiries/${list.inquiries[0].id}`,
        { status: "contacted" },
        adminHeaders,
      )
      expect(updated.data.inquiry.status).toBe("contacted")

      const stillNew = (await api.get("/admin/partnership-inquiries?status=new", adminHeaders)).data
      expect(stillNew.count).toBe(0)
      const contacted = (await api.get("/admin/partnership-inquiries?status=contacted", adminHeaders)).data
      expect(contacted.count).toBe(1)

      const badStatus = await attempt(
        api.post(`/admin/partnership-inquiries/${list.inquiries[0].id}`, { status: "invited" }, adminHeaders),
      )
      expect(badStatus.status).toBe(400)
      const missing = await attempt(
        api.post("/admin/partnership-inquiries/pinq_missing", { status: "declined" }, adminHeaders),
      )
      expect(missing.status).toBe(404)
    })

    it("requires an admin for the inquiry routes", async () => {
      expect((await attempt(api.get("/admin/partnership-inquiries"))).status).toBe(401)
      expect(
        (await attempt(api.post("/admin/partnership-inquiries/pinq_1", { status: "declined" }))).status,
      ).toBe(401)
    })
  },
})
