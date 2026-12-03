import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../../modules/ambassador"
import type AmbassadorModuleService from "../../../modules/ambassador/service"
import type {
  AdminCreateAmbassadorType,
  AdminListAmbassadorsQueryType,
} from "../../../modules/ambassador/utils/validators"
import { createAmbassadorWorkflow } from "../../../workflows/ambassador/create-ambassador"
import { ambassadorView } from "./views"

export const GET = async (
  req: MedusaRequest<unknown, AdminListAmbassadorsQueryType>,
  res: MedusaResponse
) => {
  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { status, limit, offset } = req.validatedQuery as AdminListAmbassadorsQueryType

  const [ambassadors, count] = await service.listAndCountAmbassadors(status ? { status } : {}, {
    order: { name: "ASC" },
    take: limit,
    skip: offset,
  })

  const promotionIds = ambassadors.map((ambassador) => ambassador.promotion_id)
  const { data: promotions } = promotionIds.length
    ? await query.graph({
        entity: "promotion",
        fields: ["id", "status"],
        filters: { id: promotionIds },
      })
    : { data: [] as { id: string; status: string }[] }
  const statuses = new Map<string, string>(
    promotions.map((promotion): [string, string] => [promotion.id, promotion.status as string])
  )

  res.json({
    ambassadors: ambassadors.map((ambassador) =>
      ambassadorView(ambassador, statuses.get(ambassador.promotion_id) ?? null)
    ),
    count,
    limit,
    offset,
  })
}

export const POST = async (
  req: MedusaRequest<AdminCreateAmbassadorType>,
  res: MedusaResponse
) => {
  const { result } = await createAmbassadorWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(201).json({ ambassador: ambassadorView(result, "active") })
}
