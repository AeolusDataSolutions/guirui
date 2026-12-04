import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PARTNERSHIP_MODULE } from "../../../modules/partnership"
import type PartnershipModuleService from "../../../modules/partnership/service"
import type { AdminListPartnershipInquiriesQueryType } from "../../../modules/partnership/utils/validators"

export const GET = async (
  req: MedusaRequest<unknown, AdminListPartnershipInquiriesQueryType>,
  res: MedusaResponse
) => {
  const service: PartnershipModuleService = req.scope.resolve(PARTNERSHIP_MODULE)
  const { status, limit, offset } =
    req.validatedQuery as AdminListPartnershipInquiriesQueryType

  const [inquiries, count] = await service.listAndCountPartnershipInquiries(
    status ? { status } : {},
    { order: { created_at: "DESC" }, take: limit, skip: offset }
  )
  res.json({ inquiries, count, limit, offset })
}
