import job from "../renewal-failure-alerts"
import { dispatchServiceEmail } from "../../email/dispatch"

jest.mock("../../email/dispatch", () => ({ dispatchServiceEmail: jest.fn().mockResolvedValue(true) }))

const now = new Date("2026-12-12T12:00:00Z")
const cycle = { id: "cycle_1", subscription_id: "sub_1", status: "failed", attempt_count: 1, processed_at: "2026-12-12T11:55:00Z", generated_order_id: null, last_error: "Not enough stock" }
const subscription = { id: "sub_1", reference: "SUB-X", status: "active", product_snapshot: { product_title: "Matcha", variant_title: "30g Refill" }, customer_snapshot: { email: "buyer@example.com" } }
let cycles: any[]
let current: any
const error = jest.fn()
const graph = jest.fn(async ({ entity }: { entity: string }) => ({ data: entity === "renewal_cycle" ? cycles : [current] }))
const container = { resolve: (key: string) => (key === "query" ? { graph } : { error, warn: jest.fn() }) } as any
const saved = { ...process.env }

describe("renewal failure alerts", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now)
    jest.clearAllMocks()
    process.env = { ...saved, SMTP_ENABLED: "true", MEDUSA_BACKEND_URL: "https://api.example.com" }
    delete process.env.RETAIL_SUBSCRIPTION_NOTIFY_EMAIL
    cycles = [{ ...cycle }]
    current = { ...subscription }
  })
  afterAll(() => {
    jest.useRealTimers()
    process.env = saved
  })

  it("tells staff about a renewal that failed before payment, with the next try", async () => {
    await job(container)
    expect(dispatchServiceEmail).toHaveBeenCalledTimes(1)
    expect(dispatchServiceEmail).toHaveBeenCalledWith({
      metricName: "Retail Renewal Needs Attention",
      profile: { email: "hello@guiruimatcha.com" },
      properties: {
        Reference: "SUB-X", Product: "Matcha / 30g Refill", CustomerEmail: "buyer@example.com", Reason: "Not enough stock",
        Attempts: "1 of 6", NextRetry: "2026-12-12 12:55 UTC", Stopped: false,
        AdminURL: "https://api.example.com/app/subscriptions/renewals/cycle_1",
      },
      uniqueId: "retail-renewal:cycle_1:failed",
    }, container)
  })

  it("sends a separate alert when retries stop", async () => {
    cycles = [{ ...cycle, attempt_count: 6 }]
    await job(container)
    const [payload] = jest.mocked(dispatchServiceEmail).mock.calls[0]
    expect(payload.uniqueId).toBe("retail-renewal:cycle_1:stopped")
    expect(payload.properties).toMatchObject({ Stopped: true, Attempts: "6 of 6" })
    expect(payload.properties.NextRetry).toBeUndefined()
  })

  it("uses the configured inbox", async () => {
    process.env.RETAIL_SUBSCRIPTION_NOTIFY_EMAIL = "ops@example.com"
    await job(container)
    expect(jest.mocked(dispatchServiceEmail).mock.calls[0][0].profile.email).toBe("ops@example.com")
  })

  it("leaves payment failures to the payment-failed flow", async () => {
    cycles = [{ ...cycle, generated_order_id: "order_1" }]
    await job(container)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it.each(["paused", "cancelled"])("stays quiet for a %s subscription", async (status) => {
    current = { ...subscription, status }
    await job(container)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("keeps going when one alert fails", async () => {
    cycles = [{ ...cycle }, { ...cycle, id: "cycle_2" }]
    jest.mocked(dispatchServiceEmail).mockRejectedValueOnce(new Error("smtp"))
    await job(container)
    expect(dispatchServiceEmail).toHaveBeenCalledTimes(2)
    expect(error).toHaveBeenCalledWith(expect.stringContaining("cycle_1"))
  })
})
