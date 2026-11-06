import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import type ProductReviewModuleService from "../../../modules/product-review/service"
import { photoUrlFor } from "./photo-access"
import { toAdminHelpRequest } from "../../../utils/order-help-input"
import type { AdminListOrderHelpQueryType } from "./validators"

export const GET = async (
  req: MedusaRequest<AdminListOrderHelpQueryType>,
  res: MedusaResponse
) => {
  const { order_id, limit, offset } = req.validatedQuery as AdminListOrderHelpQueryType
  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)

  const [rows, count] = await service.listAndCountOrderHelpRequests(
    order_id ? { order_id } : {},
    { order: { created_at: "DESC" }, skip: offset, take: limit }
  )

  // Photos are never public links. Each url goes through the staff-only route,
  // which checks the file belongs to this help request before streaming it.
  res.json({
    help_requests: rows.map((row) => {
      const photoIds = Array.isArray(row.photo_file_ids)
        ? row.photo_file_ids.map(String)
        : []
      return toAdminHelpRequest(
        row,
        photoIds.map((fileId) => ({ id: fileId, url: photoUrlFor(row.id, fileId) }))
      )
    }),
    count,
    limit,
    offset,
  })
}
