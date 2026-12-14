import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer, Modules } from "@medusajs/framework/utils"
import { moveSubscriptions } from "../move-subscriptions"

function makeContainer(subscriptions: { id: string; customer_id: string }[]) {
  const calls: { fn: string; args: unknown[] }[] = []
  const container = createMedusaContainer()
  container.register({
    [ContainerRegistrationKeys.QUERY]: asValue({
      graph: async (args: unknown) => {
        calls.push({ fn: "graph", args: [args] })
        return { data: subscriptions }
      },
    }),
    subscription: asValue({
      updateSubscriptions: async (...args: unknown[]) => {
        calls.push({ fn: "updateSubscriptions", args })
      },
    }),
    [ContainerRegistrationKeys.LINK]: asValue({
      dismiss: async (...args: unknown[]) => {
        calls.push({ fn: "dismiss", args })
      },
      create: async (...args: unknown[]) => {
        calls.push({ fn: "create", args })
      },
    }),
  })
  return { container, calls }
}

describe("moveSubscriptions", () => {
  it("moves the customer column and the customer link of the order's subscriptions", async () => {
    const { container, calls } = makeContainer([{ id: "sub_1", customer_id: "cus_guest" }])

    const moved = await moveSubscriptions(container, {
      cartId: "cart_1",
      fromCustomerId: "cus_guest",
      toCustomerId: "cus_new",
    })

    expect(moved).toEqual([{ id: "sub_1", customer_id: "cus_guest" }])
    expect(calls[0].args[0]).toMatchObject({
      entity: "subscription",
      filters: { cart_id: "cart_1", customer_id: "cus_guest" },
    })
    expect(calls.find((c) => c.fn === "updateSubscriptions")?.args).toEqual([
      [{ id: "sub_1", customer_id: "cus_new" }],
    ])
    expect(calls.find((c) => c.fn === "dismiss")?.args).toEqual([
      [{ subscription: { subscription_id: "sub_1" }, [Modules.CUSTOMER]: { customer_id: "cus_guest" } }],
    ])
    expect(calls.find((c) => c.fn === "create")?.args).toEqual([
      [{ subscription: { subscription_id: "sub_1" }, [Modules.CUSTOMER]: { customer_id: "cus_new" } }],
    ])
  })

  it("does nothing when the order has no subscription", async () => {
    const { container, calls } = makeContainer([])
    await moveSubscriptions(container, { cartId: "cart_1", fromCustomerId: "cus_guest", toCustomerId: "cus_new" })
    expect(calls.map((c) => c.fn)).toEqual(["graph"])
  })

  it("does nothing when the order had no customer record", async () => {
    const { container, calls } = makeContainer([])
    await moveSubscriptions(container, { cartId: "cart_1", fromCustomerId: null, toCustomerId: "cus_new" })
    expect(calls).toEqual([])
  })
})
