import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { generatePublishableKey, generateStoreHeaders } from "../utils/store"

jest.setTimeout(60 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Platform middleware characterization", () => {
      it("serves security.txt with the contact line", async () => {
        const res = await api.get("/.well-known/security.txt")
        expect(res.status).toEqual(200)
        expect(res.headers["content-type"]).toContain("text/plain")
        expect(res.data).toContain("Contact: mailto:hello@guiruimatcha.com")
      })

      it("sets security headers on every route via the /* matcher", async () => {
        const res = await api.get("/.well-known/security.txt")
        expect(res.headers["x-content-type-options"]).toEqual("nosniff")
        expect(res.headers["x-frame-options"]).toEqual("DENY")
        expect(res.headers["strict-transport-security"]).toContain("max-age=31536000")
      })

      it("rate limits sensitive auth routes after 5 attempts", async () => {
        const attempt = () =>
          api
            .post("/auth/user/emailpass", { email: "x@example.com", password: "wrong" })
            .catch((e) => e.response)
        const statuses: number[] = []
        for (let i = 0; i < 6; i++) {
          statuses.push((await attempt()).status)
        }
        expect(statuses.slice(0, 5)).not.toContain(429)
        expect(statuses[5]).toEqual(429)
      })

      it("rate limits the wholesale application route after 20 requests", async () => {
        // A valid key, otherwise Medusa refuses the request before the limiter runs.
        const storeHeaders = generateStoreHeaders({
          publishableKey: await generatePublishableKey(getContainer()),
        })
        const attempt = () =>
          api
            .post("/store/wholesale/applications", {}, storeHeaders)
            .catch((e) => e.response)
        const statuses: number[] = []
        for (let i = 0; i < 21; i++) {
          statuses.push((await attempt()).status)
        }
        expect(statuses.slice(0, 20)).not.toContain(429)
        expect(statuses[20]).toEqual(429)
      })

      it("never limits standing order routes by client IP: buyers share the app server's", async () => {
        const storeHeaders = generateStoreHeaders({
          publishableKey: await generatePublishableKey(getContainer()),
        })
        const post = (path: string) =>
          api.post(`/store/standing-orders${path}`, {}, storeHeaders).catch((e) => e.response)
        // The test before this one used up this client's auth limit.
        expect((await api.post("/store/wholesale/applications", {}, storeHeaders).catch((e) => e.response)).status).toEqual(429)
        const statuses: number[] = []
        for (let i = 0; i < 21; i++) {
          statuses.push((await post("/sord_1/estimate")).status)
        }
        statuses.push((await post("/setup-intent")).status)
        for (const action of ["skip", "pause", "resume", "cancel", "payment-method"]) {
          statuses.push((await post(`/sord_1/${action}`)).status)
        }
        expect(statuses).not.toContain(429)
      })

      it("accepts a 2 MB body on /store/order-help (body parser limit is 18mb)", async () => {
        const big = "a".repeat(2 * 1024 * 1024)
        const res = await api
          .post(
            "/store/order-help",
            { message: big },
            { headers: { "x-publishable-api-key": "pk_missing" } }
          )
          .catch((e) => e.response)
        expect(res.status).not.toEqual(413)
      })
    })
  },
})
