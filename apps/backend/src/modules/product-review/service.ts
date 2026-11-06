import { MedusaService } from "@medusajs/framework/utils"
import ProductReview from "./models/product-review"
import OrderHelpRequest from "./models/order-help-request"

class ProductReviewModuleService extends MedusaService({
  ProductReview,
  OrderHelpRequest,
}) {}

export default ProductReviewModuleService
