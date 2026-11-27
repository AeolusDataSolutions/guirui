import { readdirSync, readFileSync } from "fs"
import { join } from "path"
import { FLIGHT } from "../../scripts/guirui-catalog"
import { filterRetailOrders } from "../../utils/wholesale"

const mockRun = jest.fn().mockResolvedValue({ result: [] })
const mockDispatch = jest.fn().mockResolvedValue(true)

jest.mock("@medusajs/medusa/core-flows", () => ({
  createPromotionsWorkflow: jest.fn(() => ({ run: mockRun })),
  updateOrderWorkflow: jest.fn(() => ({ run: mockRun })),
}))
jest.mock("../../utils/klaviyo", () => ({
  dispatchKlaviyoEvent: (...args: unknown[]) => mockDispatch(...args),
}))

import flightCreditHandler from "../flight-credit"
import klaviyoOrderPlacedHandler from "../klaviyo-order-placed"

const SUBSCRIBERS_DIR = join(__dirname, "..")

// The tax subscribers read orders but must record tax for any taxed order,
// wholesale included, so they are the only allowed exception to the guard.
const TAX_SUBSCRIBERS = new Set([
  "us-sales-tax-cancel-reversal.ts",
  "us-sales-tax-commit.ts",
  "us-sales-tax-reversal.ts",
])

const isNewWholesaleSubscriber = (file: string) =>
  file.startsWith("wholesale-") || file.startsWith("klaviyo-wholesale-")

const subscriberFiles = () =>
  readdirSync(SUBSCRIBERS_DIR).filter((file) => file.endsWith(".ts"))

const channelFor = (handle: string) => ({
  id: `sc_${handle}`,
  metadata: { handle },
})

function containerFor(
  graphs: Record<string, (args: { filters?: Record<string, unknown> }) => unknown[]>,
) {
  const query = {
    graph: jest.fn(async (args: { entity: string; filters?: Record<string, unknown> }) => ({
      data: graphs[args.entity]?.(args) ?? [],
    })),
  }
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
  return {
    resolve: (key: string) => (key === "query" ? query : logger),
    query,
    logger,
  }
}

const flightOrder = (handle: string) => ({
  id: "order_flight_1",
  display_id: 1,
  created_at: "2026-12-02T00:00:00Z",
  email: "buyer@example.com",
  currency_code: "usd",
  total: 38,
  metadata: {},
  sales_channel: channelFor(handle),
  items: [
    {
      id: "item_1",
      variant_sku: FLIGHT.sku,
      unit_price: 38,
      quantity: 1,
      product_title: "Flight",
    },
  ],
})

beforeEach(() => {
  mockRun.mockClear()
  mockDispatch.mockClear()
})

describe("subscriber channel guards (static)", () => {
  it("guards every subscriber that reads an order", () => {
    const unguarded = subscriberFiles()
      .filter((file) => !TAX_SUBSCRIBERS.has(file) && !isNewWholesaleSubscriber(file))
      .filter((file) => {
        const source = readFileSync(join(SUBSCRIBERS_DIR, file), "utf8")
        return (
          /entity: "order"|orderQueryFields/.test(source) &&
          !source.includes("isWholesaleOrder(")
        )
      })
    expect(unguarded).toEqual([])
  })

  it("keeps the named tax subscribers unguarded", () => {
    for (const file of TAX_SUBSCRIBERS) {
      const source = readFileSync(join(SUBSCRIBERS_DIR, file), "utf8")
      expect(source).not.toContain("isWholesaleOrder(")
    }
  })

  it("skips wholesale customers in klaviyo-customer-created", () => {
    const source = readFileSync(join(SUBSCRIBERS_DIR, "klaviyo-customer-created.ts"), "utf8")
    expect(source).toContain("signup_channel")
    expect(source).toContain("wholesale")
  })

  it("sends password resets to the wholesale host for company members", () => {
    const source = readFileSync(join(SUBSCRIBERS_DIR, "klaviyo-password-reset.ts"), "utf8")
    expect(source).toContain('audience')
    expect(source).toContain("wholesale")
  })
})

describe("flight-credit subscriber", () => {
  const run = (handle: string) => {
    const c = containerFor({
      order: () => [flightOrder(handle)],
      promotion: () => [],
    })
    return flightCreditHandler({
      event: { data: { id: "order_flight_1" }, name: "order.placed" },
      container: c,
    } as never)
  }

  it("mints no Flight code and sends no event for a wholesale order", async () => {
    await run("wholesale")
    expect(mockRun).not.toHaveBeenCalled()
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  it("still mints the Flight code for a retail order (control)", async () => {
    await run("default")
    // promotion creation and the order metadata update
    expect(mockRun).toHaveBeenCalledTimes(2)
    expect(mockDispatch).toHaveBeenCalledTimes(1)
  })
})

describe("klaviyo-order-placed subscriber", () => {
  const run = (handle: string) => {
    const order = { ...flightOrder(handle), items: [] }
    const c = containerFor({ order: () => [order] })
    return klaviyoOrderPlacedHandler({
      event: { data: { id: "order_flight_1" }, name: "order.placed" },
      container: c,
    } as never)
  }

  it("does not send Placed Order for a wholesale order", async () => {
    await run("wholesale")
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  it("sends Placed Order for a retail order (control)", async () => {
    process.env.STOREFRONT_URL = "https://shop.example.com"
    await run("default")
    expect(mockDispatch).toHaveBeenCalled()
    expect(mockDispatch.mock.calls[0][0].metricName).toBe("Placed Order")
  })
})

describe("first-order detection", () => {
  it("ignores wholesale orders when deciding whether a retail order is the customer's first", () => {
    const retail = {
      id: "o2",
      created_at: "2026-12-02",
      sales_channel: { metadata: { handle: "default" } },
    }
    const wholesale = {
      id: "o1",
      created_at: "2026-12-01",
      sales_channel: { metadata: { handle: "wholesale" } },
    }
    expect(filterRetailOrders([wholesale, retail])).toEqual([retail])
  })
})
