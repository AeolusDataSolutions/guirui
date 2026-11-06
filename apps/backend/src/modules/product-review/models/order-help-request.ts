import { model } from "@medusajs/framework/utils"

const OrderHelpRequest = model.define("order_help_request", {
  id: model.id({ prefix: "ohr" }).primaryKey(),
  order_id: model.text().index(),
  customer_id: model.text().nullable(),
  email: model.text(),
  reason: model.enum(["damaged", "wrong_item", "lost", "other"]),
  item_ids: model.json(),
  note: model.text(),
  photo_file_ids: model.json(),
})

export default OrderHelpRequest
