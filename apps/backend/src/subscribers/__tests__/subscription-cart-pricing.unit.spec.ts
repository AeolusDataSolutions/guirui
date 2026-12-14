import type { MedusaContainer } from "@medusajs/framework/types"

const mockRun = jest.fn().mockResolvedValue({ result: {} })

jest.mock(
  "@reorderjs/reorder/workflows/sync-subscription-cart-pricing",
  () => ({
    syncSubscriptionCartPricingWorkflow: jest.fn(() => ({ run: mockRun })),
  })
)

import subscriptionCartPricingHandler from "../subscription-cart-pricing"

function containerFor(carts: unknown[]) {
  const query = { graph: jest.fn(async () => ({ data: carts })) }
  const logger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  }
  const updateCarts = jest.fn().mockResolvedValue([])
  return {
    resolve: (key: string) => {
      if (key === "query") return query
      if (key === "logger") return logger
      if (key === "cart") return { updateCarts }
      return logger
    },
    query,
    logger,
    updateCarts,
  }
}

const baseCart = {
  id: "cart_1",
  region_id: "reg_ca",
  currency_code: "cad",
  completed_at: null,
  metadata: { subscription_pricing_key: "reg_us:usd" },
  items: [
    {
      metadata: { is_subscription: "true" },
      adjustments: [{ provider_id: "subscription_discount" }],
    },
  ],
}

beforeEach(() => {
  mockRun.mockClear()
  mockRun.mockResolvedValue({ result: {} })
})

describe("subscription-cart-pricing subscriber", () => {
  it("re-syncs the discount when the cart moves to another region", async () => {
    const c = containerFor([baseCart])
    await subscriptionCartPricingHandler({
      event: { name: "cart.updated", data: { id: "cart_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(c.updateCarts).toHaveBeenCalledWith([
      expect.objectContaining({
        id: "cart_1",
        metadata: expect.objectContaining({
          subscription_pricing_key: "reg_ca:cad",
        }),
      }),
    ])
    expect(mockRun).toHaveBeenCalledWith({ input: { cart_id: "cart_1" } })
  })

  it("does nothing when the cart was already priced for this region", async () => {
    const cart = {
      ...baseCart,
      metadata: { subscription_pricing_key: "reg_ca:cad" },
    }
    const c = containerFor([cart])
    await subscriptionCartPricingHandler({
      event: { name: "cart.updated", data: { id: "cart_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(c.updateCarts).not.toHaveBeenCalled()
    expect(mockRun).not.toHaveBeenCalled()
  })

  it("ignores renewal template carts", async () => {
    const cart = { ...baseCart, metadata: { ...baseCart.metadata, renewal_template: true } }
    const c = containerFor([cart])
    await subscriptionCartPricingHandler({
      event: { name: "cart.updated", data: { id: "cart_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(c.updateCarts).not.toHaveBeenCalled()
    expect(mockRun).not.toHaveBeenCalled()
  })

  it("ignores carts without a subscription discount", async () => {
    const cart = {
      ...baseCart,
      items: [{ metadata: { is_subscription: "true" }, adjustments: [] }],
    }
    const c = containerFor([cart])
    await subscriptionCartPricingHandler({
      event: { name: "cart.updated", data: { id: "cart_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(c.updateCarts).not.toHaveBeenCalled()
    expect(mockRun).not.toHaveBeenCalled()
  })

  it("releases the claim when the sync fails so a later update retries", async () => {
    mockRun.mockRejectedValue(new Error("boom"))
    const c = containerFor([baseCart])
    await subscriptionCartPricingHandler({
      event: { name: "cart.updated", data: { id: "cart_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(c.updateCarts).toHaveBeenLastCalledWith([
      expect.objectContaining({
        metadata: expect.objectContaining({ subscription_pricing_key: null }),
      }),
    ])
    expect(c.logger.warn).toHaveBeenCalled()
  })
})
