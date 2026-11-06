import { model } from "@medusajs/framework/utils"

const ProductReview = model
  .define("product_review", {
    id: model.id({ prefix: "prev" }).primaryKey(),
    product_id: model.text(),
    variant_id: model.text().nullable(),
    order_id: model.text(),
    customer_id: model.text().nullable(),
    email: model.text(),
    display_name: model.text(),
    rating: model.number(),
    title: model.text().nullable(),
    body: model.text().nullable(),
    private_feedback: model.text().nullable(),
    status: model.enum(["pending", "approved", "rejected"]).default("pending"),
    reject_reason: model.text().nullable(),
    verified_purchase: model.boolean().default(false),
    reply_body: model.text().nullable(),
    replied_at: model.dateTime().nullable(),
    published_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["order_id", "product_id"], unique: true },
    { on: ["product_id", "status"] },
  ])

export default ProductReview
