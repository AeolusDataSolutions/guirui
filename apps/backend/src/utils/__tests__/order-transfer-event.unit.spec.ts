import { buildOrderTransferRequested } from "../order-transfer-event"

const order = {
  id: "order_1",
  display_id: 9,
  email: " Buyer@Example.com ",
  shipping_address: { country_code: "CA" },
}

describe("buildOrderTransferRequested", () => {
  const previous = process.env.STOREFRONT_URL
  beforeEach(() => {
    process.env.STOREFRONT_URL = "https://shop.example/"
  })
  afterAll(() => {
    process.env.STOREFRONT_URL = previous
  })

  it("names the order by its public code", () => {
    const event = buildOrderTransferRequested({
      order: { ...order, order_code: { code: "GR-7K3M9Q" } },
      token: "t",
      orderChangeId: "ordch_1",
    })
    expect(event?.properties.OrderNumber).toBe("GR-7K3M9Q")
  })

  it("addresses the order email and links to the storefront transfer page", () => {
    expect(buildOrderTransferRequested({ order, token: "t/k", orderChangeId: "ordch_1" })).toEqual({
      metricName: "Order Transfer Requested",
      profile: { email: "Buyer@Example.com" },
      properties: {
        OrderId: "order_1",
        OrderNumber: "#9",
        ConfirmURL: "https://shop.example/ca/order/order_1/transfer/t%2Fk",
      },
      uniqueId: "order-transfer-ordch_1",
    })
  })

  it("falls back to the us storefront without a shipping country", () => {
    const built = buildOrderTransferRequested({
      order: { ...order, shipping_address: null },
      token: "tok",
      orderChangeId: "ordch_1",
    })
    expect(built?.properties.ConfirmURL).toBe("https://shop.example/us/order/order_1/transfer/tok")
  })

  it("returns null without an email or a token", () => {
    expect(buildOrderTransferRequested({ order: { ...order, email: " " }, token: "t", orderChangeId: "c" })).toBeNull()
    expect(buildOrderTransferRequested({ order, token: "", orderChangeId: "c" })).toBeNull()
  })
})
