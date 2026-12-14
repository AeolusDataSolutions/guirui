import { model } from "@medusajs/framework/utils"

/**
 * The public, non-sequential code shown to customers instead of the order's
 * display_id (which leaks order volume). One row per order.
 */
const OrderCode = model
  .define("order_code", {
    id: model.id({ prefix: "ordcode" }).primaryKey(),
    code: model.text(),
    order_id: model.text(),
  })
  .indexes([
    { on: ["code"], unique: true },
    { on: ["order_id"], unique: true },
  ])

export default OrderCode
