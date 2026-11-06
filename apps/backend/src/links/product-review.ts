import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import ProductReviewModule from "../modules/product-review"

// Read-only: reviews hold product_id, so the link is only used to query
// a review's product. Nothing creates or dismisses this link.
export default defineLink(
  {
    linkable: ProductReviewModule.linkable.productReview,
    field: "product_id",
  },
  ProductModule.linkable.product,
  { readOnly: true }
)
