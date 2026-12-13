import handler from "../email-order-canceled"
import { dispatchServiceEmail } from "../../email/dispatch"

jest.mock("../../email/dispatch", () => ({
  isEmailDelivery: jest.fn().mockResolvedValue(true),
  dispatchServiceEmail: jest.fn().mockResolvedValue(true),
}))

let order: any
let cycles: any[]
const graph = jest.fn(async ({ entity }: { entity: string }) => ({ data: entity === "renewal_cycle" ? cycles : [order] }))
const container = { resolve: (key: string) => (key === "query" ? { graph } : { warn: jest.fn() }) }
const run = () => handler({ event: { name: "guirui.email.order-canceled", data: { id: "order_1" } }, container } as never)

describe("order canceled email", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    order = { id: "order_1", email: "buyer@example.com", items: [], metadata: {} }
    cycles = []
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
})
