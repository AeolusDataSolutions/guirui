import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { generatePublishableKey, generateStoreHeaders } from "../utils/store"

jest.setTimeout(60_000)

const LIST_UUID = "f58bc3fb-033d-4ca8-9088-b66319bb15e1"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const requests: { url: string | undefined; body: unknown }[] = []
    const server = createServer(async (req, res) => {
      const buffers: Buffer[] = []
      for await (const chunk of req) buffers.push(chunk)
      const body = JSON.parse(Buffer.concat(buffers).toString("utf8"))
      requests.push({ url: req.url, body })
      res.statusCode = body.email === "offline@example.com" ? 503 : 200
      res.setHeader("content-type", "application/json")
      res.end(JSON.stringify({ data: { has_optin: true } }))
    })

    beforeAll(async () => {
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
      process.env.LISTMONK_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      process.env.LISTMONK_NEWSLETTER_LIST_UUID = LIST_UUID
    })

    afterAll(async () => {
      delete process.env.LISTMONK_URL
      delete process.env.LISTMONK_NEWSLETTER_LIST_UUID
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    })

    const headers = async () => generateStoreHeaders({
      publishableKey: await generatePublishableKey(getContainer()),
    })

    it("returns a retryable response for an immediate resubscription", async () => {
      const store = await headers()
      const input = { email: "optin@example.com" }
      const result = await api.post("/store/newsletter", input, store)
      expect(result.status).toBe(202)
      expect(result.data).toEqual({ accepted: true })
      const retry = await api.post("/store/newsletter", { email: "OPTIN@example.com" }, {
        ...store,
        validateStatus: () => true,
      })
      expect(retry.status).toBe(429)
      expect(Number(retry.headers["retry-after"])).toBeGreaterThan(0)
      expect(Number(retry.headers["retry-after"])).toBeLessThanOrEqual(60)
      expect(requests).toEqual([{
        url: "/api/public/subscription",
        body: { email: input.email, list_uuids: [LIST_UUID] },
      }])
    })

    it("allows the storefront browser's CORS preflight", async () => {
      const origin = (process.env.STORE_CORS || "http://localhost:8000").split(",")[0].trim()
      const response = await api.options("/store/newsletter", {
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type,x-publishable-api-key",
        },
      })
      expect(response.headers["access-control-allow-origin"]).toBe(origin)
      expect(response.headers["access-control-allow-methods"]).toContain("POST")
      expect(response.headers["access-control-allow-headers"].toLowerCase()).toContain("x-publishable-api-key")
      expect(response.headers["access-control-allow-headers"].toLowerCase()).toContain("content-type")
    })

    it("rejects tracking properties instead of forwarding them", async () => {
      await expect(api.post("/store/newsletter", {
        email: "private@example.com",
        properties: { purchase_history: "private" },
      }, await headers())).rejects.toMatchObject({ response: { status: 400 } })
      expect(requests.some(({ body }) => JSON.stringify(body).includes("private@example.com"))).toBe(false)
    })

    it("returns a retryable error when listmonk is unavailable", async () => {
      await expect(api.post("/store/newsletter", { email: "offline@example.com" }, await headers()))
        .rejects.toMatchObject({ response: { status: 503, data: { type: "newsletter_unavailable" } } })
    })
  },
})
