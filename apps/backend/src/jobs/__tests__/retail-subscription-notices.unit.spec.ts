import job from "../retail-subscription-notices"
import { dispatchServiceEmail } from "../../email/dispatch"

jest.mock("../../email/dispatch", () => ({ dispatchServiceEmail: jest.fn().mockResolvedValue(true) }))

const now = new Date("2026-12-04T00:00:00Z")
const subscription = { id: "sub_1", status: "active", started_at: "2026-12-03T12:00:00Z", next_renewal_at: "2026-12-06T00:00:00Z", product_snapshot: { sku: "GR-CM-R30", product_title: "Matcha" }, customer_snapshot: { email: "buyer@example.com" } }
const cycle = { id: "cycle_1", subscription_id: "sub_1", status: "scheduled", scheduled_for: "2026-12-06T00:00:00Z" }
const dunning = { id: "case_1", subscription_id: "sub_1", renewal_cycle_id: "old_cycle", status: "open", created_at: "2026-12-03T23:00:00Z", metadata: { origin: "renewal_payment_failure" } }
let currentCase: typeof dunning | undefined
let currentSubscription: typeof subscription
let currentCycleSubscription: string
const graph = jest.fn()
const container = { resolve: (key: string) => key === "query" ? { graph } : { warn: jest.fn(), error: jest.fn() } } as any

describe("retail subscription notice job", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now)
    process.env.RETAIL_SUBSCRIPTION_EMAIL_ENABLED = "true"
    process.env.RETAIL_SUBSCRIPTION_EMAIL_START_AT = "2026-12-03T00:00:00Z"
    process.env.SMTP_ENABLED = "true"
    jest.clearAllMocks()
    currentCase = { ...dunning }
    currentSubscription = { ...subscription }
    currentCycleSubscription = "sub_1"
    graph.mockImplementation(async ({ entity, filters }) => {
      if (entity === "subscription") return { data: [currentSubscription] }
      if (entity === "renewal_cycle") return { data: [filters.id === "old_cycle" ? { id: "old_cycle", subscription_id: currentCycleSubscription } : cycle] }
      if (entity === "dunning_case") return { data: filters.id ? (currentCase ? [currentCase] : []) : [dunning] }
      if (entity === "subscription_log") return { data: [{ id: "log_1", subscription_id: "sub_1", event_type: "subscription.created", created_at: now }] }
      throw new Error(`Unexpected entity ${entity} ${filters}`)
    })
  })
  afterEach(() => { jest.useRealTimers(); delete process.env.RETAIL_SUBSCRIPTION_EMAIL_ENABLED; delete process.env.RETAIL_SUBSCRIPTION_EMAIL_START_AT; delete process.env.SMTP_ENABLED })
  it("uses stable delivery keys for each event and cycle across retries", async () => {
    await job(container)
    await job(container)
    const ids = (dispatchServiceEmail as jest.Mock).mock.calls.map(([payload]) => payload.uniqueId)
    expect(ids).toEqual(["retail-subscription:sub_1:started", "retail-subscription:sub_1:payment-failed:old_cycle", "retail-subscription:sub_1:reminder:cycle_1", "retail-subscription:sub_1:started", "retail-subscription:sub_1:payment-failed:old_cycle", "retail-subscription:sub_1:reminder:cycle_1"])
  })
  it("suppresses a case recovered after discovery", async () => {
    currentCase = { ...dunning, status: "recovered" }
    await job(container)
    expect((dispatchServiceEmail as jest.Mock).mock.calls.some(([payload]) => payload.metricName === "Retail Subscription Payment Failed")).toBe(false)
  })
  it.each([
    { status: "paused" },
    { status: "cancelled" },
    { paused_at: now },
    { cancelled_at: now },
    { cancel_effective_at: now },
    { started_at: "2026-12-02T00:00:00Z" },
  ])("suppresses a payment notice for ineligible subscription %p", async (patch) => {
    currentSubscription = { ...subscription, ...patch }
    await job(container)
    expect((dispatchServiceEmail as jest.Mock).mock.calls.some(([payload]) => payload.metricName === "Retail Subscription Payment Failed")).toBe(false)
  })
  it("suppresses a payment notice when the current cycle belongs to another subscription", async () => {
    currentCycleSubscription = "sub_other"
    await job(container)
    expect((dispatchServiceEmail as jest.Mock).mock.calls.some(([payload]) => payload.metricName === "Retail Subscription Payment Failed")).toBe(false)
  })
  it("sends a payment notice for an unresolved case on a past due subscription", async () => {
    currentSubscription = { ...subscription, status: "past_due" }
    await job(container)
    expect((dispatchServiceEmail as jest.Mock).mock.calls.some(([payload]) => payload.uniqueId === "retail-subscription:sub_1:payment-failed:old_cycle")).toBe(true)
  })
  it("fails closed without an activation timestamp", async () => {
    delete process.env.RETAIL_SUBSCRIPTION_EMAIL_START_AT
    await job(container)
    expect(graph).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })
})
