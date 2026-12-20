export type ChitChatsMode = "sandbox" | "live"

export const PACKAGE_TYPES = ["parcel", "thick_envelope", "envelope"] as const
export type PackageType = (typeof PACKAGE_TYPES)[number]

export type Manufacturer = {
  contact: string
  street: string
  city: string
  province_code: string
  postal_code: string
  country_code: string
}

export type ChitChatsConfig = {
  enabled: boolean
  mode: ChitChatsMode
  clientId: string
  apiToken: string
  /** Includes the client path, for example https://host/api/v1/clients/123. Empty when off. */
  baseUrl: string
  manufacturer: Manufacturer | null
  /** CHIT_CHATS_AUTO_LABEL: buy a label when an order is placed. Off by default. */
  autoLabel: boolean
}

export type ChitChatsRate = {
  postage_type: string
  postage_description?: string | null
  delivery_time_description?: string | null
  tracking_type_description?: string | null
  /** Total to pay, as a string in CAD. */
  payment_amount: string
  tariff_fee?: string | null
}

export type ChitChatsShipmentLine = {
  sku_code?: string | null
  quantity?: number | string | null
}

export type ChitChatsShipment = {
  id: string
  status: string
  order_id: string | null
  line_items: ChitChatsShipmentLine[]
  rates: ChitChatsRate[]
  carrier: string | null
  carrier_tracking_code: string | null
  tracking_url: string | null
  purchase_amount: string | null
  postage_type: string | null
  postage_label_pdf_url: string | null
  /** The Chit Chats batch the shipment belongs to. Null when in none. */
  batch_id: string | null
  to_name: string | null
}

export type ChitChatsBatch = {
  id: string
  status: string
  description: string | null
  created_at: string | null
  /** Carries an access token: show it to staff, never store it. Empty once received. */
  label_pdf_url: string | null
}

export type ShipmentListFilter = {
  status?: string
  batch_id?: string
}

export type ShipmentLinePayload = {
  quantity: number
  description: string
  value_amount: string
  currency_code: string
  hs_tariff_code?: string
  origin_country?: string
  sku_code: string
  weight?: number
  weight_unit?: "g"
  manufacturer_contact?: string
  manufacturer_street?: string
  manufacturer_city?: string
  manufacturer_postal_code?: string
  manufacturer_province_code?: string
  manufacturer_country_code?: string
}

export type ShipmentPayload = {
  name: string
  address_1: string
  address_2?: string
  city: string
  province_code: string
  postal_code: string
  country_code: string
  email?: string
  package_contents: "merchandise"
  value: string
  value_currency: "usd" | "cad"
  order_id: string
  order_store: "other"
  package_type: PackageType
  weight_unit: "g"
  weight: number
  size_unit: "cm"
  size_x: number
  size_y: number
  size_z: number
  postage_type: "unknown"
  ship_date: "today"
  line_items: ShipmentLinePayload[]
}

export type Parcel = {
  package_type: PackageType
  weight_g: number
  length_cm: number
  width_cm: number
  height_cm: number
}

export type SelectedItem = { id: string; quantity: number }

/** What the admin chose when buying: carried in additional_data.chit_chats. */
export type LabelChoice = {
  shipment_id: string
  postage_type: string
  expected_amount: string
  items: SelectedItem[]
}

/** Stored on the Medusa fulfillment (fulfillment.data). */
export type StoredLabelData = {
  chit_chats_shipment_id: string
  postage_type: string
  carrier: string | null
  amount_cad: string
}

export const CHIT_CHATS_PROVIDER_ID = "chit-chats_chit-chats"
export const CHIT_CHATS_OPTION_ID = "chit-chats"
export const CHIT_CHATS_TYPE_CODE = "chit-chats"
export const CHIT_CHATS_OPTION_NAME = "Chit Chats (staff)"
