import { createNewsletterSignup } from "../listmonk"

const LIST_UUID = "f58bc3fb-033d-4ca8-9088-b66319bb15e1"
const settings = { LISTMONK_URL: "http://listmonk:9000", LISTMONK_NEWSLETTER_LIST_UUID: LIST_UUID }
const accepted = () => Response.json({ data: { has_optin: true } })

it("passes only the address and configured double opt-in list to the internal endpoint", async () => {
  const request = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(accepted())
  await createNewsletterSignup(settings, request)(" Buyer@example.com ")
  expect(request).toHaveBeenCalledWith(new URL("http://listmonk:9000/api/public/subscription"), expect.objectContaining({
    method: "POST",
    redirect: "error",
    body: JSON.stringify({ email: "buyer@example.com", list_uuids: [LIST_UUID] }),
  }))
})

it("coalesces concurrent requests, asks for a retry during cooldown, and forwards after it", async () => {
  let time = 1
  const request = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockImplementation(async () => accepted())
  const signup = createNewsletterSignup(settings, request, () => time)
  await Promise.all([signup("buyer@example.com"), signup("BUYER@example.com")])
  expect(request).toHaveBeenCalledTimes(1)
  await expect(signup("buyer@example.com")).resolves.toEqual({ retryAfter: 60 })
  expect(request).toHaveBeenCalledTimes(1)
  time += 60_001
  await expect(signup("buyer@example.com")).resolves.toEqual({})
  expect(request).toHaveBeenCalledTimes(2)
})

it("fails honestly on a malformed success or an outage without poisoning future attempts", async () => {
  const request = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValueOnce(Response.json({ data: false }))
    .mockRejectedValueOnce(new Error("private upstream address"))
    .mockResolvedValueOnce(accepted())
  const signup = createNewsletterSignup(settings, request)
  await expect(signup("buyer@example.com")).rejects.toThrow("temporarily unavailable")
  await expect(signup("buyer@example.com")).rejects.toThrow("temporarily unavailable")
  await expect(signup("buyer@example.com")).resolves.toEqual({})
  expect(request).toHaveBeenCalledTimes(3)
})

it("refuses unconfigured listmonk instead of reporting an accepted signup", async () => {
  const request = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
  await expect(createNewsletterSignup({}, request)("buyer@example.com")).rejects.toThrow("temporarily unavailable")
  expect(request).not.toHaveBeenCalled()
})
