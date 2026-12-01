import { model } from "@medusajs/framework/utils"
import { StandingOrderItem } from "./standing-order-item"
import { StandingOrderRun } from "./standing-order-run"

/**
 * A repeating wholesale order. Dates (`next_ship_on`) are `YYYY-MM-DD` text,
 * never timestamps, so a clock change cannot move them. `source_order_id` is
 * unique among live rows: one placed order starts at most one standing order.
 */
export const StandingOrder = model
  .define("standing_order", {
    id: model.id({ prefix: "sord" }).primaryKey(),
    customer_id: model.text().index(),
    company_id: model.text().index(),
    source_order_id: model.text(),
    region_id: model.text(),
    currency_code: model.text(),
    status: model.enum(["active", "paused", "canceled"]).default("active"),
    paused_reason: model.text().nullable(),
    cadence_weeks: model.number(),
    ship_day: model.number(),
    next_ship_on: model.text().nullable(),
    skip_next: model.boolean().default(false),
    shipping_address: model.json(),
    provider_id: model.text(),
    payment_method_id: model.text().nullable(),
    card_brand: model.text().nullable(),
    card_last4: model.text().nullable(),
    consent_version: model.text(),
    consented_at: model.dateTime(),
    items: model.hasMany(() => StandingOrderItem),
    runs: model.hasMany(() => StandingOrderRun),
  })
  .indexes([{ on: ["source_order_id"], unique: true }])
  .cascades({ delete: ["items", "runs"] })
