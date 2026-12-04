import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { subscribeNewsletter } from "./newsletter-client"

const form = new FormData()
form.set("email", "buyer@example.com")
form.set("properties", "private")
const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubEnv("NEXT_PUBLIC_MEDUSA_BACKEND_URL", "https://api.example.com")
  vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test")
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("newsletter signup", () => {
  it("posts directly to Medusa with the public key and only the email", async () => {
    fetchMock.mockResolvedValue(Response.json({ accepted: true }, { status: 202 }))
    await expect(subscribeNewsletter({ status: "idle" }, form)).resolves.toEqual({ status: "success" })
    expect(fetchMock).toHaveBeenCalledWith(new URL("https://api.example.com/store/newsletter"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-publishable-api-key": "pk_test" },
      credentials: "omit",
      body: JSON.stringify({ email: "buyer@example.com" }),
    })
  })

  it("shows retry feedback for a visitor who hits the rate limit", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 429 }))
    await expect(subscribeNewsletter({ status: "idle" }, form)).resolves.toMatchObject({
      status: "error",
      message: expect.stringContaining("Too many newsletter signups"),
    })
  })

  it("does not show success when Medusa returns an unrelated page", async () => {
    fetchMock.mockResolvedValue(new Response("<html>error</html>"))
    await expect(subscribeNewsletter({ status: "idle" }, form)).resolves.toMatchObject({ status: "error" })
  })
})
