import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { AdminUpdateAmbassadorType } from "../../../../modules/ambassador/utils/validators"
import { updateAmbassadorWorkflow } from "../../../../workflows/ambassador/update-ambassador"
import { ambassadorView } from "../views"

export const POST = async (
  req: MedusaRequest<AdminUpdateAmbassadorType>,
  res: MedusaResponse
) => {
  const { result } = await updateAmbassadorWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "promotion",
    fields: ["id", "status"],
    filters: { id: result.promotion_id },
  })
  res.json({
    ambassador: ambassadorView(result, (data[0]?.status as string | undefined) ?? null),
  })
}
