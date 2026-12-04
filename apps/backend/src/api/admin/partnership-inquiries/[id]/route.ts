import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { AdminUpdatePartnershipInquiryType } from "../../../../modules/partnership/utils/validators"
import { updatePartnershipInquiryWorkflow } from "../../../../workflows/partnership/update-partnership-inquiry"

export const POST = async (
  req: MedusaRequest<AdminUpdatePartnershipInquiryType>,
  res: MedusaResponse
) => {
  const { result } = await updatePartnershipInquiryWorkflow(req.scope).run({
    input: { id: req.params.id, status: req.validatedBody.status },
  })
  res.json({ inquiry: result })
}
