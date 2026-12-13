import handler from "../email-order-canceled"
import { dispatchServiceEmail } from "../../email/dispatch"

jest.mock("../../email/dispatch", () => ({
  isEmailDelivery: jest.fn().mockResolvedValue(true),
  dispatchServiceEmail: jest.fn().mockResolvedValue(true),
}))

let order: any
let cycles: any[]
let dunningCases: any[]
const graph = jest.fn(async ({ entity, filters }: { entity: string; filters?: any }) => ({
  data: entity === "renewal_cycle" ? cycles : entity === "dunning_case" ? dunningCases.filter((c) => c.renewal_order_id === filters?.renewal_order_id && c.status === filters?.status) : [order],
}))
const container = { resolve: (key: string) => (key === "query" ? { graph } : { warn: jest.fn() }) }
const run = () => handler({ event: { name: "guirui.email.order-canceled", data: { id: "order_1" } }, container } as never)

describe("order canceled email", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    order = { id: "order_1", email: "buyer@example.com", items: [], metadata: {} }
    cycles = []
    dunningCases = []
  })

  it("tells the customer about an ordinary canceled order", async () => {
    await run()
    expect(dispatchServiceEmail).toHaveBeenCalledTimes(1)
  })

  it("stays quiet when a renewal attempt was canceled before payment", async () => {
    order.metadata = { renewal_cycle_id: "cycle_1" }
    cycles = [{ id: "cycle_1", generated_order_id: null }]
    await run()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("stays quiet about an earlier attempt after a later one succeeded", async () => {
    order.metadata = { renewal_cycle_id: "cycle_1" }
    cycles = [{ id: "cycle_1", generated_order_id: "order_2" }]
    await run()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("tells the customer when their real renewal order is canceled", async () => {
    order.metadata = { renewal_cycle_id: "cycle_1" }
    cycles = [{ id: "cycle_1", generated_order_id: "order_1" }]
    await run()
    expect(dispatchServiceEmail).toHaveBeenCalledTimes(1)
  })

  describe("renewal orders canceled because payment failed for good", () => {
    beforeEach(() => {
      order.metadata = { renewal_cycle_id: "cycle_1" }
      cycles = [{ id: "cycle_1", generated_order_id: "order_1" }]
    })

    it("stays quiet because the pause email covers it", async () => {
      dunningCases = [{ id: "case_1", renewal_order_id: "order_1", status: "unrecovered" }]
      await run()
      expect(dispatchServiceEmail).not.toHaveBeenCalled()
    })

    it("still tells the customer when the case is not unrecovered", async () => {
      dunningCases = [{ id: "case_1", renewal_order_id: "order_1", status: "open" }]
      await run()
      expect(dispatchServiceEmail).toHaveBeenCalledTimes(1)
    })

    it("still tells the customer when the renewal had no dunning case", async () => {
      await run()
      expect(dispatchServiceEmail).toHaveBeenCalledTimes(1)
    })
  })
})
