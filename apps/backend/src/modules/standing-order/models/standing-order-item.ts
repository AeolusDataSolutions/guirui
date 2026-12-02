import { model } from "@medusajs/framework/utils"
import { StandingOrder } from "./standing-order"

/** A variant and quantity on a standing order. `held_amount` is in dollars. */
export const StandingOrderItem = model.define("standing_order_item", {
  id: model.id({ prefix: "soitem" }).primaryKey(),
  variant_id: model.text(),
  quantity: model.number(),
  held_amount: model.bigNumber().nullable(),
  held_until: model.text().nullable(),
  standing_order: model.belongsTo(() => StandingOrder, { mappedBy: "items" }),
})
