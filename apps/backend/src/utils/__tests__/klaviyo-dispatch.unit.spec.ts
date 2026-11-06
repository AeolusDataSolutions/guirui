import { dispatchKlaviyoEvent, type KlaviyoEventPayload } from "../klaviyo"
import { emailHash } from "../order-links"

const savedKey = process.env.KLAVIYO_API_KEY
const savedFetch = global.fetch

const payload: KlaviyoEventPayload = {
  metricName: "Shipped Order",
  profile: { email: "buyer@example.com" },
  properties: {
    OrderId: "order_01",
    HelpURL: "https://shop.example.com/us/order/help/SECRETTOKEN",
    Items: [{ ItemName: "Summit", ReviewURL: "https://shop.example.com/us/review/SECRETTOKEN?rating=5" }],
  },
  uniqueId: "shipped-ful_01",
}

function fakeLogger() {
  return { debug: jest.fn() }
}

afterEach(() => {
  if (savedKey === undefined) {
    delete process.env.KLAVIYO_API_KEY
  } else {
    process.env.KLAVIYO_API_KEY = savedKey
  }
  global.fetch = savedFetch
})

describe("dispatchKlaviyoEvent without KLAVIYO_API_KEY", () => {
  beforeEach(() => {
    delete process.env.KLAVIYO_API_KEY
  })

  it("does not call Klaviyo and resolves false", async () => {
    const fetchMock = jest.fn()
    global.fetch = fetchMock as unknown as typeof fetch
    const logger = fakeLogger()

    await expect(dispatchKlaviyoEvent(payload, logger)).resolves.toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("logs the would-be payload once at debug level", async () => {
    const logger = fakeLogger()
    await dispatchKlaviyoEvent(payload, logger)

    expect(logger.debug).toHaveBeenCalledTimes(1)
    const line = String(logger.debug.mock.calls[0][0])
    expect(line).toContain("would send Shipped Order")
    expect(line).toContain("shipped-ful_01")
    expect(line).toContain("Summit")
  })

  it("keeps the email and link tokens out of the log line", async () => {
    const logger = fakeLogger()
    await dispatchKlaviyoEvent(payload, logger)

    const line = String(logger.debug.mock.calls[0][0])
    expect(line).not.toContain("buyer@example.com")
    expect(line).not.toContain("SECRETTOKEN")
    expect(line).toContain(emailHash("buyer@example.com"))
  })

  it("treats an empty key as unset", async () => {
    process.env.KLAVIYO_API_KEY = ""
    const fetchMock = jest.fn()
    global.fetch = fetchMock as unknown as typeof fetch
    const logger = fakeLogger()

    await expect(dispatchKlaviyoEvent(payload, logger)).resolves.toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(logger.debug).toHaveBeenCalledTimes(1)
  })
})

describe("dispatchKlaviyoEvent with KLAVIYO_API_KEY", () => {
  beforeEach(() => {
    process.env.KLAVIYO_API_KEY = "pk_test_123"
  })

  it("sends the event to Klaviyo and resolves true on success", async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 202, text: async () => "" })
    global.fetch = fetchMock as unknown as typeof fetch
    const logger = fakeLogger()

    await expect(dispatchKlaviyoEvent(payload, logger)).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe("https://a.klaviyo.com/api/events/")
    expect(logger.debug).not.toHaveBeenCalled()
  })

  it("resolves false when Klaviyo rejects the event", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => "bad",
    }) as unknown as typeof fetch
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined)

    await expect(dispatchKlaviyoEvent(payload, fakeLogger())).resolves.toBe(false)
    errorSpy.mockRestore()
  })
})
