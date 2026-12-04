import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AMBASSADOR_MODULE } from "../../../modules/ambassador"
import type AmbassadorModuleService from "../../../modules/ambassador/service"
import type { AdminListAmbassadorApplicationsQueryType } from "../../../modules/ambassador/utils/validators"

export const GET = async (
  req: MedusaRequest<unknown, AdminListAmbassadorApplicationsQueryType>,
  res: MedusaResponse
) => {
  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)
  const { status, limit, offset } =
    req.validatedQuery as AdminListAmbassadorApplicationsQueryType

  const [applications, count] = await service.listAndCountAmbassadorApplications(
    status ? { status } : {},
    { order: { created_at: "DESC" }, take: limit, skip: offset }
  )
  res.json({ applications, count, limit, offset })
}
