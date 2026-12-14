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
let startedMembers: any[] | null = null
let startOrder: any = null
let sentStartedKeys = new Set<string>()
const catalogPrices: Record<string, number> = { var_line_1: 25, var_line_2: 35 }
const listNotifications = jest.fn(async ({ resource_id }: { resource_id: string }) =>
  sentStartedKeys.has(resource_id) ? [{ status: "success" }] : []
)
const container = {
  resolve: (key: string) =>
    key === "query" ? { graph } : key === "notification" ? { listNotifications } : { warn: jest.fn(), error: jest.fn() },
} as any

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
    startedMembers = null
    startOrder = null
    sentStartedKeys = new Set()
    graph.mockImplementation(async ({ entity, filters }) => {
      if (entity === "subscription") return { data: startedMembers ?? [currentSubscription] }
      if (entity === "subscription_order") {
        return { data: filters.order_id && startedMembers ? startedMembers.map((s) => ({ subscription_id: s.id, order_id: filters.order_id })) : [] }
      }
      if (entity === "order") return { data: startOrder ? [startOrder] : [] }
      if (entity === "product_variant") {
        return { data: filters.id.map((id: string) => ({ id, calculated_price: { calculated_amount: catalogPrices[id] } })) }
      }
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
  describe("pause for failed payment", () => {
    const pausedAt = "2026-12-03T20:00:00.000Z"
    const paused = (patch: Record<string, unknown> = {}) => ({ ...subscription, status: "paused", paused_at: pausedAt, metadata: { pause_context: { reason: "payment_failed" } }, ...patch }) as any
    const pauseEmails = () => (dispatchServiceEmail as jest.Mock).mock.calls.map(([payload]) => payload).filter((payload) => payload.metricName === "Retail Subscription Paused")
    it("emails once per pause, keyed by when it was paused", async () => {
      currentSubscription = paused()
      await job(container)
      await job(container)
      expect(pauseEmails().map((payload) => payload.uniqueId)).toEqual([
        "retail-subscription:sub_1:payment-paused:2026-12-03T20:00:00.000Z",
        "retail-subscription:sub_1:payment-paused:2026-12-03T20:00:00.000Z",
      ])
      expect(pauseEmails()[0].profile.email).toBe("buyer@example.com")
    })
    it("sends a new key for a later pause", async () => {
      currentSubscription = paused({ paused_at: "2026-12-03T22:00:00.000Z" })
      await job(container)
      expect(pauseEmails().map((payload) => payload.uniqueId)).toEqual(["retail-subscription:sub_1:payment-paused:2026-12-03T22:00:00.000Z"])
    })
    it.each([
      ["a customer pause", { metadata: { pause_context: { reason: "traveling" } } }],
      ["a pause with no reason", { metadata: { pause_context: { reason: null } } }],
      ["a pause with no context", { metadata: {} }],
      ["a resumed subscription", { status: "active", paused_at: null }],
      ["a canceled subscription", { status: "cancelled" }],
      ["a subscription with a cancellation date", { cancel_effective_at: now }],
      ["a cancelled_at date", { cancelled_at: now }],
      ["a subscription that started before notices began", { started_at: "2026-12-02T00:00:00Z" }],
      ["a pause older than a day", { paused_at: "2026-12-02T20:00:00.000Z" }],
      ["a pause before notices began", { paused_at: "2026-12-02T23:00:00.000Z" }],
      ["a pause in the future", { paused_at: "2026-12-04T01:00:00.000Z" }],
    ])("sends nothing for %s", async (_name, patch) => {
      currentSubscription = paused(patch)
      await job(container)
      expect(pauseEmails()).toEqual([])
    })
  })
  it("fails closed without an activation timestamp", async () => {
    delete process.env.RETAIL_SUBSCRIPTION_EMAIL_START_AT
    await job(container)
    expect(graph).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })
  it("sends one order-scoped email for subscriptions started by the same order", async () => {
    startedMembers = [member("sub_1", "SUB-X", "line_1"), member("sub_2", "SUB-X-2", "line_2")]
    startOrder = orderWith(startedMembers)
    await job(container)
    const started = (dispatchServiceEmail as jest.Mock).mock.calls
      .map(([payload]) => payload)
      .filter((payload) => payload.uniqueId?.includes(":started"))
    expect(started.map((payload) => payload.uniqueId)).toEqual(["retail-subscription:order:order_1:started"])
    expect(started[0].metricName).toBe("Retail Subscriptions Started")
    expect(started[0].properties.Subscriptions).toEqual([
      expect.objectContaining({ Reference: "SUB-X", RenewalPrice: "USD\u00a022.50" }),
      expect.objectContaining({ Reference: "SUB-X-2", RenewalPrice: "USD\u00a031.50" }),
    ])
  })
  it("does not send the per-subscription keys once an order has two subscriptions", async () => {
    startedMembers = [member("sub_1", "SUB-X", "line_1"), member("sub_2", "SUB-X-2", "line_2")]
    startOrder = orderWith(startedMembers)
    await job(container)
    const keys = (dispatchServiceEmail as jest.Mock).mock.calls.map(([payload]) => payload.uniqueId)
    expect(keys).not.toContain("retail-subscription:sub_1:started")
    expect(keys).not.toContain("retail-subscription:sub_2:started")
  })
  it("keeps one email for an order with a single subscription", async () => {
    startedMembers = [member("sub_1", "SUB-X", "line_1")]
    startOrder = orderWith(startedMembers)
    await job(container)
    const keys = (dispatchServiceEmail as jest.Mock).mock.calls.map(([payload]) => payload.uniqueId)
    expect(keys).toContain("retail-subscription:sub_1:started")
    expect(keys).not.toContain("retail-subscription:order:order_1:started")
  })
  it("sends a late subscription its own email when a sibling's single email already went out", async () => {
    startedMembers = [member("sub_1", "SUB-X", "line_1"), member("sub_2", "SUB-X-2", "line_2")]
    startOrder = orderWith(startedMembers)
    sentStartedKeys = new Set(["guirui-email:retail-subscription:sub_2:started"])
    await job(container)
    const keys = (dispatchServiceEmail as jest.Mock).mock.calls.map(([payload]) => payload.uniqueId)
    expect(keys.filter((key) => String(key).includes(":started"))).toEqual(["retail-subscription:sub_1:started"])
  })
})

function member(id: string, reference: string, lineId: string) {
  return {
    ...subscription,
    id,
    reference,
    variant_id: `var_${lineId}`,
    pricing_snapshot: { discount_type: "percentage", discount_value: 10 },
    metadata: { source_order_id: "order_1", source_line_item_id: lineId },
  }
}

// The first order's lines carry starter-tin prices; renewals must not use them.
function orderWith(members: any[]) {
  return {
    id: "order_1",
    currency_code: "usd",
    region_id: "reg_1",
    items: members.map((entry) => ({ variant_id: "var_tin", quantity: 1, unit_price: 48, total: 43.2, metadata: { is_subscription: true, source_line_item_id: entry.metadata.source_line_item_id } })),
  }
}
