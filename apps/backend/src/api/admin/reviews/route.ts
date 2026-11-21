import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import type ProductReviewModuleService from "../../../modules/product-review/service"
import { pendingFirst } from "../../../modules/product-review/utils/review-views"
import type { AdminListReviewsQueryType } from "./validators"

export const GET = async (
  req: MedusaRequest<AdminListReviewsQueryType>,
  res: MedusaResponse
) => {
  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { status, product_id, order_id, limit, offset } =
    req.validatedQuery as AdminListReviewsQueryType

  const filters = {
    ...(status ? { status } : {}),
    ...(product_id ? { product_id } : {}),
    ...(order_id ? { order_id } : {}),
  }

  // Pending first, then newest. Lists are small for a DTC store, so the
  // partition runs over the filtered set before paging.
  const all = await service.listProductReviews(filters, {
    order: { created_at: "DESC" },
  })
  const sorted = pendingFirst(all)
  const page = sorted.slice(offset, offset + limit)

  const productIds = [...new Set(page.map((review) => review.product_id))]
  const { data: products } = productIds.length
    ? await query.graph({
        entity: "product",
        fields: ["id", "title"],
        filters: { id: productIds },
      })
    : { data: [] as { id: string; title: string }[] }
  const titles = new Map<string, string>(
    products.map((product): [string, string] => [product.id, product.title])
  )

  res.json({
    reviews: page.map((review) => ({
      ...review,
      product_title: titles.get(review.product_id) ?? null,
    })),
    count: sorted.length,
    limit,
    offset,
  })
}
