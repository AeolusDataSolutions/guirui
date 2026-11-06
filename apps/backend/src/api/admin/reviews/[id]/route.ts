import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { updateProductReviewWorkflow } from "../../../../workflows/update-product-review"
import type { AdminReviewActionType } from "../validators"

export const POST = async (
  req: MedusaRequest<AdminReviewActionType>,
  res: MedusaResponse
) => {
  const { result } = await updateProductReviewWorkflow(req.scope).run({
    input: {
      review_id: req.params.id,
      action: req.validatedBody,
    },
  })
  res.json({ review: result })
}
