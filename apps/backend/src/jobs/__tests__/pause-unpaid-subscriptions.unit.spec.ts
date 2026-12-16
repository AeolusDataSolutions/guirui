import job, { config } from "../pause-unpaid-subscriptions"
import { PAYMENT_PAUSE_REASON } from "../../utils/payment-pause-reason"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { pauseSubscriptionWorkflow } from "@reorderjs/reorder/workflows"

const cancelRun = jest.fn()
const pauseRun = jest.fn()
jest.mock("@medusajs/medusa/core-flows", () => ({ cancelOrderWorkflow: jest.fn(() => ({ run: cancelRun })) }))
jest.mock("@reorderjs/reorder/workflows", () => ({ pauseSubscriptionWorkflow: jest.fn(() => ({ run: pauseRun })) }))

type Row = Record<string, any>
let pastDue: Row[]
let current: Record<string, Row | undefined>
let cases: Record<string, Row[]>
let orders: Record<string, Row | undefined>
const error = jest.fn()
const defaultGraph = async ({ entity, filters }: { entity: string; filters: Row }) => {
  if (entity === "subscription") return { data: filters.status ? pastDue : [current[filters.id]].filter(Boolean) }
  if (entity === "dunning_case") return { data: cases[filters.subscription_id] ?? [] }
  if (entity === "order") return { data: [orders[filters.id]].filter(Boolean) }
  throw new Error(`Unexpected entity ${entity}`)
}
const graph = jest.fn(defaultGraph as (args: any) => Promise<any>)
const container = { resolve: (key: string) => (key === "query" ? { graph } : { error, warn: jest.fn(), info: jest.fn() }) } as any

const unrecovered = (overrides: Row = {}) => ({ id: "case_1", subscription_id: "sub_1", status: "unrecovered", renewal_order_id: "order_1", created_at: "2026-12-10T00:00:00Z", ...overrides })
const unpaidOrder = (overrides: Row = {}) => ({ id: "order_1", status: "pending", payment_collections: [{ id: "paycol_1", captured_amount: 0, payments: [], payment_sessions: [{ status: "error" }] }], ...overrides })

describe("pause unpaid subscriptions job", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    cancelRun.mockReset()
    pauseRun.mockReset()
    graph.mockImplementation(defaultGraph)
    pastDue = [{ id: "sub_1" }]
    current = { sub_1: { id: "sub_1", status: "past_due" } }
    cases = { sub_1: [unrecovered()] }
    orders = { order_1: unpaidOrder() }
  })

  it("runs every 15 minutes", () => {
    expect(config.schedule).toBe("*/15 * * * *")
    expect(PAYMENT_PAUSE_REASON).toBe("payment_failed")
  })

  it("cancels the unpaid renewal order, then pauses the subscription for payment", async () => {
    const order: string[] = []
    cancelRun.mockImplementation(async () => { order.push("cancel") })
    pauseRun.mockImplementation(async () => { order.push("pause") })
    await job(container)
    expect(cancelOrderWorkflow).toHaveBeenCalledWith(container)
    expect(cancelRun).toHaveBeenCalledWith({ input: { order_id: "order_1" } })
    expect(pauseRun).toHaveBeenCalledWith({ input: { id: "sub_1", reason: "payment_failed" } })
    expect(order).toEqual(["cancel", "pause"])
    expect(error).not.toHaveBeenCalled()
  })

  it("does not cancel an order that is already canceled, and still pauses", async () => {
    orders = { order_1: unpaidOrder({ status: "canceled" }) }
    await job(container)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(pauseRun).toHaveBeenCalledTimes(1)
  })

  it("pauses without an order to cancel when the case has no renewal order", async () => {
    cases = { sub_1: [unrecovered({ renewal_order_id: null })] }
    await job(container)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(pauseRun).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["a payment exists", [{ id: "pay_1" }], 0, "error"],
    ["money was captured", [], 28, "error"],
    ["a payment is still pending", [], 0, "pending"],
    ["a payment waits for the customer", [], 0, "requires_more"],
  ])("changes nothing and logs an error when %s", async (_name, payments, captured, session) => {
    orders = { order_1: unpaidOrder({ payment_collections: [{ id: "paycol_1", captured_amount: captured, payments, payment_sessions: [{ status: session }] }] }) }
    await job(container)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(pauseRun).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledTimes(1)
    expect(error.mock.calls[0][0]).toContain("sub_1")
    expect(error.mock.calls[0][0]).toContain("order_1")
  })

  it("changes nothing when the renewal order cannot be found", async () => {
    orders = {}
    await job(container)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(pauseRun).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledTimes(1)
  })

  it("leaves the subscription past due for the next run when the cancel fails", async () => {
    cancelRun.mockRejectedValueOnce(new Error("cancel failed"))
    await job(container)
    expect(pauseRun).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledTimes(1)
    await job(container)
    expect(cancelRun).toHaveBeenCalledTimes(2)
    expect(pauseRun).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["an open case", "open"],
    ["a retry scheduled", "retry_scheduled"],
    ["a recovered case", "recovered"],
  ])("leaves a subscription with %s alone", async (_name, status) => {
    cases = { sub_1: [unrecovered({ status })] }
    await job(container)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(pauseRun).not.toHaveBeenCalled()
  })

  it("looks only at the newest case, whatever order they come back in", async () => {
    cases = { sub_1: [unrecovered({ id: "old", created_at: "2026-11-01T00:00:00Z" }), unrecovered({ id: "new", status: "open", created_at: "2026-12-11T00:00:00Z" })] }
    await job(container)
    expect(pauseRun).not.toHaveBeenCalled()
    cases = { sub_1: [unrecovered({ id: "new", created_at: "2026-12-11T00:00:00Z" }), unrecovered({ id: "old", status: "open", created_at: "2026-11-01T00:00:00Z" })] }
    await job(container)
    expect(pauseRun).toHaveBeenCalledTimes(1)
  })

  it("leaves a subscription with no cases alone", async () => {
    cases = {}
    await job(container)
    expect(pauseRun).not.toHaveBeenCalled()
  })

  it("skips a subscription that stopped being past due since the scan", async () => {
    current = { sub_1: { id: "sub_1", status: "active" } }
    await job(container)
    expect(cancelRun).not.toHaveBeenCalled()
    expect(pauseRun).not.toHaveBeenCalled()
  })

  it("keeps going when one subscription fails", async () => {
    pastDue = [{ id: "sub_1" }, { id: "sub_2" }]
    current = { sub_1: { id: "sub_1", status: "past_due" }, sub_2: { id: "sub_2", status: "past_due" } }
    cases = { sub_1: [unrecovered()], sub_2: [unrecovered({ id: "case_2", subscription_id: "sub_2", renewal_order_id: "order_2" })] }
    orders = { order_1: unpaidOrder(), order_2: unpaidOrder({ id: "order_2" }) }
    cancelRun.mockRejectedValueOnce(new Error("boom"))
    await job(container)
    expect(error).toHaveBeenCalledTimes(1)
    expect(pauseRun).toHaveBeenCalledTimes(1)
    expect(pauseRun).toHaveBeenCalledWith({ input: { id: "sub_2", reason: "payment_failed" } })
  })

  it("collects the past due ids before pausing, so paging cannot skip rows", async () => {
    const all = Array.from({ length: 150 }, (_, index) => ({ id: `sub_${String(index).padStart(3, "0")}` }))
    let remaining = all.map((row) => ({ ...row }))
    current = Object.fromEntries(all.map((row) => [row.id, { id: row.id, status: "past_due" }]))
    cases = Object.fromEntries(all.map((row) => [row.id, [unrecovered({ subscription_id: row.id, renewal_order_id: null })]]))
    graph.mockImplementation(async ({ entity, filters, pagination }: any) => {
      if (entity === "subscription" && filters.status) {
        const skip = pagination?.skip ?? 0
        return { data: remaining.slice(skip, skip + (pagination?.take ?? remaining.length)) }
      }
      if (entity === "subscription") return { data: [current[filters.id]] }
      if (entity === "dunning_case") return { data: cases[filters.subscription_id] ?? [] }
      return { data: [] }
    })
    pauseRun.mockImplementation(async ({ input }: any) => { remaining = remaining.filter((row) => row.id !== input.id) })
    await job(container)
    expect(pauseRun).toHaveBeenCalledTimes(150)
  })
})
