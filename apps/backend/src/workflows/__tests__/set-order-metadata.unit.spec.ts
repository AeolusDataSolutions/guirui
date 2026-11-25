import { asValue } from "@medusajs/framework/awilix"
import { createMedusaContainer, Modules } from "@medusajs/framework/utils"
import { setOrderMetadataWorkflow } from "../set-order-metadata"

type Call = { method: string; args: unknown[] }

function makeContainer(status: string) {
  const calls: Call[] = []
  const orderModule = {
    listOrders: async (...args: unknown[]) => {
      calls.push({ method: "listOrders", args })
      return [{ id: "order_1", status, metadata: { old: 1 } }]
    },
    updateOrders: async (selector: unknown, update: Record<string, unknown>) => {
      calls.push({ method: "updateOrders", args: [selector, update] })
      return [{ id: "order_1", status, ...update }]
    },
  }
  const container = createMedusaContainer()
  container.register({ [Modules.ORDER]: asValue(orderModule) })
  return { container, calls }
}

describe("setOrderMetadataWorkflow", () => {
  it("writes the metadata of a canceled order, which updateOrderWorkflow refuses", async () => {
    const { container, calls } = makeContainer("canceled")
    const metadata = { old: 1, us_sales_tax_reversals: { re_1: "taxrev_1" } }

    const { result } = await setOrderMetadataWorkflow(container).run({
      input: { id: "order_1", metadata },
    })

    const update = calls.find((call) => call.method === "updateOrders")
    expect(update?.args).toEqual([{ id: "order_1" }, { metadata }])
    expect(result).toEqual([{ id: "order_1", status: "canceled", metadata }])
  })

  it("writes the metadata of an open order the same way", async () => {
    const { container, calls } = makeContainer("pending")

    await setOrderMetadataWorkflow(container).run({
      input: { id: "order_1", metadata: { a: "b" } },
    })

    expect(calls.find((call) => call.method === "updateOrders")?.args).toEqual([
      { id: "order_1" },
      { metadata: { a: "b" } },
    ])
  })
})
