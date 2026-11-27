import { readdirSync, readFileSync } from "fs"
import { join } from "path"
import type { MedusaContainer } from "@medusajs/framework/types"
import { FLIGHT } from "../../scripts/guirui-catalog"
import { filterRetailOrders, WholesaleEvents } from "../../utils/wholesale"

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
import klaviyoWholesaleOrderPlacedHandler from "../klaviyo-wholesale-order-placed"
import wholesaleApplicationSubmittedHandler from "../wholesale-application-submitted"
import wholesaleCompanyApprovedHandler from "../wholesale-company-approved"
import wholesaleCompanyRejectedHandler from "../wholesale-company-rejected"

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

describe("wholesale application subscribers", () => {
  const applicant = { email: "applicant@example.com" }
  const company = { id: "comp_1", employees: [{ customer: applicant }] }
  const subscribers = [
    [WholesaleEvents.ApplicationSubmitted, wholesaleApplicationSubmittedHandler],
    [WholesaleEvents.Approved, wholesaleCompanyApprovedHandler],
    [WholesaleEvents.Rejected, wholesaleCompanyRejectedHandler],
  ] as const

  describe.each(subscribers)("%s", (name, handler) => {
    it.each([
      ["company", []],
      ["applicant", [{ ...company, employees: [{ customer: null }] }]],
    ])("skips dispatch when the %s is missing", async (_missing, companies) => {
      const c = containerFor({ company: () => companies })
      await expect(handler({
        event: { name, data: { id: company.id } },
        container: c as unknown as MedusaContainer,
        pluginOptions: {},
      })).resolves.toBeUndefined()
      expect(c.logger.error).not.toHaveBeenCalled()
      expect(mockDispatch).not.toHaveBeenCalled()
    })
  })

  it("omits Reason when the rejection event only has an id and the company has internal approval notes", async () => {
    const c = containerFor({
      company: () => [{ ...company, notes: "Internal approval notes for staff only" }],
    })
    await wholesaleCompanyRejectedHandler({
      event: { name: WholesaleEvents.Rejected, data: { id: company.id } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(mockDispatch).toHaveBeenCalledTimes(1)
    expect(mockDispatch.mock.calls[0][0].properties).not.toHaveProperty("Reason")
  })

  it("sends the reason from the rejection event to the applicant", async () => {
    const reason = "Out of area"
    const c = containerFor({ company: () => [company] })
    await wholesaleCompanyRejectedHandler({
      event: { name: WholesaleEvents.Rejected, data: { id: company.id, reason } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
      metricName: "Wholesale Application Rejected",
      profile: { email: applicant.email },
      properties: expect.objectContaining({ Reason: reason }),
    }), c.logger)
  })

  it.each([
    ["cafes@example.com", "cafes@example.com"],
    [undefined, "cafes@guiruimatcha.com"],
  ])("uses WHOLESALE_NOTIFY_EMAIL %s to resolve the internal recipient", async (notifyEmail, expected) => {
    const env = jest.replaceProperty(process, "env", { ...process.env })
    try {
      if (notifyEmail === undefined) {
        delete process.env.WHOLESALE_NOTIFY_EMAIL
      } else {
        process.env.WHOLESALE_NOTIFY_EMAIL = notifyEmail
      }
      const c = containerFor({ company: () => [company] })
      await wholesaleApplicationSubmittedHandler({
        event: { name: WholesaleEvents.ApplicationSubmitted, data: { id: company.id } },
        container: c as unknown as MedusaContainer,
        pluginOptions: {},
      })

      expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
        metricName: "Wholesale Application Internal Notice",
        profile: { email: expected },
      }), c.logger)
    } finally {
      env.restore()
    }
  })
})

describe("klaviyo-wholesale-order-placed subscriber", () => {
  const order = {
    ...flightOrder("wholesale"),
    customer: { employee: { company: { name: "Test Cafe" } } },
  }

  it.each([
    ["a missing order", []],
    ["a missing company", [{ ...order, customer: { employee: { company: null } } }]],
    ["a missing applicant", [{ ...order, customer: null }]],
    ["a missing recipient email", [{ ...order, email: null }]],
    ["a retail order", [{ ...order, sales_channel: channelFor("default") }]],
  ])("skips dispatch for %s", async (_scenario, orders) => {
    const c = containerFor({ order: () => orders })
    await expect(klaviyoWholesaleOrderPlacedHandler({
      event: { name: "order.placed", data: { id: order.id } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })).resolves.toBeUndefined()
    expect(c.logger.error).not.toHaveBeenCalled()
    expect(mockDispatch).not.toHaveBeenCalled()
  })
})
