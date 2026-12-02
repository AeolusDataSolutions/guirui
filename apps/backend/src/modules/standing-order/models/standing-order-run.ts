import { model } from "@medusajs/framework/utils"
import { StandingOrder } from "./standing-order"

/**
 * One shipment of a standing order. `ship_on` and `retry_on` are `YYYY-MM-DD`
 * text. `told_amount` is in dollars. `told_lines` are the items the reminder told
 * the buyer, `{ variant_id, quantity, unit }` with `unit` in dollars: the run
 * ships those quantities, so an edit made after the reminder that was not told
 * is for the following run. A standing order has at most one live run per
 * `ship_on`.
 */
export const StandingOrderRun = model
  .define("standing_order_run", {
    id: model.id({ prefix: "sorun" }).primaryKey(),
    ship_on: model.text(),
    status: model
      .enum([
        "scheduled",
        "reminded",
        "processing",
        "succeeded",
        "held",
        "failed",
        "skipped",
        "needs_attention",
      ])
      .default("scheduled"),
    told_amount: model.bigNumber().nullable(),
    told_lines: model.json().nullable(),
    reminded_at: model.dateTime().nullable(),
    attempt: model.number().default(1),
    confirmed_attempt: model.number().default(0),
    retry_on: model.text().nullable(),
    cart_id: model.text().nullable(),
    payment_session_id: model.text().nullable(),
    payment_intent_id: model.text().nullable(),
    completion_attempts: model.number().default(0),
    last_completion_at: model.dateTime().nullable(),
    refunded_at: model.dateTime().nullable(),
    order_id: model.text().nullable(),
    last_error: model.text().nullable(),
    standing_order: model.belongsTo(() => StandingOrder, { mappedBy: "runs" }),
  })
  .indexes([
    { on: ["standing_order_id", "ship_on"], unique: true },
    { on: ["status", "ship_on"] },
    { on: ["retry_on"] },
    // The admin order page looks a placed order's run up by it.
    { on: ["order_id"] },
  ])
