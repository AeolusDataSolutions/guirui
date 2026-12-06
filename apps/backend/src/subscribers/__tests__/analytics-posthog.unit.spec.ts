import analyticsOrderPlacedHandler from "../analytics-posthog"

describe("analyticsOrderPlacedHandler", () => {
  it("short-circuits without querying when POSTHOG_API_KEY is unset", async () => {
    const prev = process.env.POSTHOG_API_KEY
    delete process.env.POSTHOG_API_KEY

    const graph = jest.fn()
    const container = {
      resolve: () => ({ graph }),
    } as any

    try {
      await analyticsOrderPlacedHandler({
        event: { name: "order.placed", data: { id: "order_1" } },
        container,
      } as any)
      expect(graph).not.toHaveBeenCalled()
    } finally {
      if (prev !== undefined) process.env.POSTHOG_API_KEY = prev
    }
  })
})
