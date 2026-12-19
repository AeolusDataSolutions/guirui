import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../../email/dispatch"
import emailDeliveryCreatedHandler from "../email-delivery-created"

jest.mock("../../email/dispatch", () => ({
  dispatchServiceEmail: jest.fn(),
  isEmailDelivery: jest.fn(),
}))

const order = (handle?: string) => ({
  id: "order_1",
  display_id: 7,
  email: "buyer@cafe.test",
  currency_code: "usd",
  sales_channel: { id: "sc_1", metadata: handle ? { handle } : null },
  shipping_address: { country_code: "us" },
  items: [{ id: "line_1", product_title: "Grove", quantity: 1 }],
  fulfillments: [
    {
      id: "ful_1",
      items: [{ line_item_id: "line_1", quantity: 1 }],
      labels: [{ tracking_number: "GFUS0001", tracking_url: "https://chitchats.com/tracking/ABC" }],
    },
  ],
  customer: { employee: { company: { name: "Grove Cafe" } } },
})

function run(data: ReturnType<typeof order>, event: Record<string, unknown> = { id: "ful_1" }) {
  const logger = { warn: jest.fn() }
  const graph = jest.fn(async ({ entity }: { entity: string }) => ({
    data: entity === "fulfillment" ? [{ id: "ful_1", order: { id: "order_1" } }] : [data],
  }))
  const container = {
    resolve: (key: string) => (key === ContainerRegistrationKeys.LOGGER ? logger : { graph }),
  }
  return emailDeliveryCreatedHandler({
    event: { name: "delivery.created", data: event },
    container,
    pluginOptions: {},
  } as never)
}

const sent = () => jest.mocked(dispatchServiceEmail).mock.calls.map(([payload]) => payload)

describe("emailDeliveryCreatedHandler", () => {
  beforeEach(() => {
    jest.resetAllMocks()
    jest.mocked(isEmailDelivery).mockResolvedValue(true)
  })

  it("sends wholesale buyers the wholesale email only", async () => {
    await run(order("wholesale"))
    expect(sent()).toEqual([
      expect.objectContaining({
        metricName: "Wholesale Order Delivered",
        properties: expect.objectContaining({
          CompanyName: "Grove Cafe",
          OrderId: "order_1",
        }),
      }),
    ])
  })

  it("keeps the retail email for retail orders", async () => {
    await run(order())
    expect(sent()).toEqual([expect.objectContaining({ metricName: "Delivered Order" })])
  })

  it("sends nothing when staff turn the notification off", async () => {
    await run(order("wholesale"), { id: "ful_1", no_notification: true })
    expect(sent()).toEqual([])
  })
})
