import { buildPanel } from "../panel"
import { config, shipment } from "./fixtures"

const raw = {
  id: "order_1",
  status: "pending",
  currency_code: "usd",
  shipping_address: { country_code: "us" },
  items: [
    { id: "a", title: "A", quantity: { numeric_: 3 }, detail: { fulfilled_quantity: { numeric_: 1 } }, variant: { sku: "SA", weight: 50, product: { title: "A" } } },
    { id: "b", title: "B", quantity: 1, detail: { fulfilled_quantity: 1 }, variant: { sku: "SB", product: { title: "B" } } },
  ],
  fulfillments: [
    {
      id: "ful_1",
      provider_id: "chit-chats_chit-chats",
      canceled_at: null,
      shipped_at: null,
      data: { chit_chats_shipment_id: "s1", postage_type: "usps_ground", amount_cad: "12.50" },
      labels: [{ tracking_number: "9400", tracking_url: "https://t.test/9400" }],
    },
    { id: "ful_2", provider_id: "chit-chats_chit-chats", canceled_at: "2026-01-01", data: { chit_chats_shipment_id: "s0" }, labels: [] },
    { id: "ful_3", provider_id: "manual_manual", data: {}, labels: [] },
  ],
}

describe("buildPanel", () => {
  it("lists unfulfilled items and live labels", async () => {
    const panel = await buildPanel({
      order: raw,
      config: config(),
      read: async () => shipment({ status: "in_transit", carrier_tracking_code: "9401", purchase_amount: "12.50", postage_label_pdf_url: "https://pdf.test/x.pdf" }),
    })
    expect(panel.enabled).toBe(true)
    expect(panel.mode).toBe("sandbox")
    expect(panel.items).toEqual([{ id: "a", title: "A", sku: "SA", quantity: 2, weight_g: 50 }])
    expect(panel.labels).toEqual([
      {
        fulfillment_id: "ful_1",
        shipment_id: "s1",
        status: "in_transit",
        postage_type: "usps_ground",
        amount_cad: "12.50",
        tracking_number: "9401",
        tracking_url: "https://t.test/9400",
        label_pdf_url: "https://pdf.test/x.pdf",
        shipped: false,
        unavailable: false,
      },
    ])
  })

  it("falls back to stored tracking when Chit Chats is down", async () => {
    const panel = await buildPanel({
      order: raw,
      config: config(),
      read: async () => {
        throw new Error("down")
      },
    })
    expect(panel.labels[0]).toMatchObject({
      status: null,
      tracking_number: "9400",
      tracking_url: "https://t.test/9400",
      amount_cad: "12.50",
      label_pdf_url: null,
      unavailable: true,
    })
  })

  it("does not call Chit Chats when it is off", async () => {
    const read = jest.fn()
    const panel = await buildPanel({ order: raw, config: config({ enabled: false }), read })
    expect(read).not.toHaveBeenCalled()
    expect(panel.enabled).toBe(false)
    expect(panel.labels[0].unavailable).toBe(true)
  })
})
