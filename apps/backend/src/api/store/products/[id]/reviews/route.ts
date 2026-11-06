import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import type ProductReviewModuleService from "../../../../../modules/product-review/service"
import { reviewSummary } from "../../../../../modules/product-review/utils/summary"
import { toStoreReview } from "../../../../../modules/product-review/utils/review-views"
import { reviewSortOrder } from "../../../../../modules/product-review/utils/review-order"
import type { StoreListReviewsQueryType } from "./validators"

export const GET = async (
  req: MedusaRequest<StoreListReviewsQueryType>,
  res: MedusaResponse
) => {
  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const { limit, offset, order } = req.validatedQuery as StoreListReviewsQueryType
  const productId = req.params.id

  const [rows, count] = await service.listAndCountProductReviews(
    { product_id: productId, status: "approved" },
    { skip: offset, take: limit, order: reviewSortOrder(order) }
  )

  // The summary covers every approved review, not just this page.
  const approved = await service.listProductReviews(
    { product_id: productId, status: "approved" },
    { select: ["rating"] }
  )
  const summary = reviewSummary(approved.map((review) => review.rating))

  res.json({
    reviews: rows.map(toStoreReview),
    count,
    limit,
    offset,
    summary: {
      average: summary.average,
      count: summary.count,
      distribution: summary.distribution,
    },
  })
}
