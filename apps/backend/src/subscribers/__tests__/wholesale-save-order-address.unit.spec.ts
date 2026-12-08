import type { MedusaContainer } from "@medusajs/framework/types"

const mockRun = jest.fn().mockResolvedValue({ result: [] })

jest.mock("@medusajs/medusa/core-flows", () => ({
  createCustomerAddressesWorkflow: jest.fn(() => ({ run: mockRun })),
}))

import wholesaleSaveOrderAddressHandler from "../wholesale-save-order-address"

function containerFor(orders: unknown[]) {
  const query = {
    graph: jest.fn(async () => ({ data: orders })),
  }
  const logger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  }
  return {
    resolve: (key: string) => (key === "query" ? query : logger),
    query,
    logger,
  }
}

const baseOrder = {
  id: "order_1",
  customer_id: "cus_1",
  sales_channel: { id: "sc_wholesale", metadata: { handle: "wholesale" } },
  shipping_address: {
    first_name: "Ada",
    last_name: "Lovelace",
    company: "Analytical Cafe",
    address_1: "123 Tea St",
    address_2: null,
    city: "Portland",
    province: "OR",
    postal_code: "97201",
    country_code: "us",
    phone: "503-555-0100",
  },
  customer: {
    id: "cus_1",
    addresses: [],
  },
}

beforeEach(() => {
  mockRun.mockClear()
  mockRun.mockResolvedValue({ result: [] })
})

describe("wholesale-save-order-address subscriber", () => {
  it("saves a new shipping address on a wholesale order.placed event", async () => {
    const c = containerFor([baseOrder])
    await wholesaleSaveOrderAddressHandler({
      event: { name: "order.placed", data: { id: "order_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(mockRun).toHaveBeenCalledTimes(1)
    expect(mockRun).toHaveBeenCalledWith({
      input: {
        addresses: [
          expect.objectContaining({
            customer_id: "cus_1",
            address_1: "123 Tea St",
            country_code: "us",
            is_default_shipping: true,
            metadata: { source: "checkout_order" },
          }),
        ],
      },
    })
    expect(c.logger.info).toHaveBeenCalledTimes(1)
  })

  it("skips retail orders", async () => {
    const c = containerFor([
      {
        ...baseOrder,
        sales_channel: { id: "sc_default", metadata: { handle: "default" } },
      },
    ])
    await wholesaleSaveOrderAddressHandler({
      event: { name: "order.placed", data: { id: "order_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(mockRun).not.toHaveBeenCalled()
  })

  it("skips when the address already exists in customer.addresses", async () => {
    const c = containerFor([
      {
        ...baseOrder,
        customer: {
          id: "cus_1",
          addresses: [{ ...baseOrder.shipping_address, is_default_shipping: true }],
        },
      },
    ])
    await wholesaleSaveOrderAddressHandler({
      event: { name: "order.placed", data: { id: "order_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(mockRun).not.toHaveBeenCalled()
  })

  it.each([
    ["missing order", []],
    ["missing customer_id", [{ ...baseOrder, customer_id: null }]],
    ["missing shipping_address", [{ ...baseOrder, shipping_address: null }]],
  ])("skips when %s", async (_label, orders) => {
    const c = containerFor(orders)
    await wholesaleSaveOrderAddressHandler({
      event: { name: "order.placed", data: { id: "order_1" } },
      container: c as unknown as MedusaContainer,
      pluginOptions: {},
    })

    expect(mockRun).not.toHaveBeenCalled()
    expect(c.logger.warn).not.toHaveBeenCalled()
  })

  it("logs a warning and does not throw if createCustomerAddressesWorkflow fails", async () => {
    mockRun.mockRejectedValueOnce(new Error("db error"))
    const c = containerFor([baseOrder])

    await expect(
      wholesaleSaveOrderAddressHandler({
        event: { name: "order.placed", data: { id: "order_1" } },
        container: c as unknown as MedusaContainer,
        pluginOptions: {},
      }),
    ).resolves.toBeUndefined()

    expect(c.logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("db error"),
    )
  })
})
