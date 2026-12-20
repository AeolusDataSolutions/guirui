import type { LineFacts, OrderFacts } from "../order-facts"
import type { ChitChatsConfig, ChitChatsShipment, Parcel } from "../types"

export const TOKEN = "tok_fixture_secret"

export const config = (overrides: Partial<ChitChatsConfig> = {}): ChitChatsConfig => ({
  enabled: true,
  mode: "sandbox",
  clientId: "42",
  apiToken: TOKEN,
  baseUrl: "https://fake.test/api/v1/clients/42",
  manufacturer: null,
  autoLabel: false,
  ...overrides,
})

export const line = (overrides: Partial<LineFacts> = {}): LineFacts => ({
  id: "item_1",
  title: "03 Grove",
  sku: "GROVE-30",
  quantity: 2,
  unfulfilled: 2,
  paid_unit: 30,
  list_unit: 35,
  customs_unit: null,
  weight_g: 100,
  hs_code: "0902.10.9050",
  origin_country: "cn",
  profile_id: "sp_1",
  requires_shipping: true,
  ...overrides,
})

export const order = (overrides: Partial<OrderFacts> = {}): OrderFacts => ({
  id: "order_1",
  status: "pending",
  currency_code: "usd",
  email: "ada@example.com",
  address: {
    first_name: "Ada",
    last_name: "Buyer",
    company: "",
    address_1: "1 Main St",
    address_2: "",
    city: "Seattle",
    province: "WA",
    postal_code: "98101",
    country_code: "us",
  },
  items: [line()],
  ...overrides,
})

export const parcel: Parcel = {
  package_type: "parcel",
  weight_g: 250,
  length_cm: 20,
  width_cm: 15,
  height_cm: 8,
}

export const shipment = (overrides: Partial<ChitChatsShipment> = {}): ChitChatsShipment => ({
  id: "ship_1",
  status: "unpaid",
  order_id: "order_1",
  line_items: [{ sku_code: "GROVE-30", quantity: 2 }],
  rates: [
    { postage_type: "usps_ground", payment_amount: "12.50", postage_description: "USPS Ground" },
    { postage_type: "ups_ground", payment_amount: "9.10" },
  ],
  carrier: null,
  carrier_tracking_code: null,
  tracking_url: null,
  purchase_amount: null,
  postage_type: null,
  postage_label_pdf_url: null,
  batch_id: null,
  to_name: null,
  ...overrides,
})
