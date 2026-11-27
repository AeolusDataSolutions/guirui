import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { rejectCompanyWorkflow } from "../../../../../workflows/wholesale/reject-company"
import type { AdminRejectCompanyType } from "../../validators"

export const POST = async (
  req: AuthenticatedMedusaRequest<AdminRejectCompanyType>,
  res: MedusaResponse,
) => {
  const { id } = req.params

  await rejectCompanyWorkflow(req.scope).run({
    input: {
      company_id: id,
      rejected_by: req.auth_context.actor_id,
      reason: req.validatedBody.reason,
    },
  })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [company],
  } = await query.graph(
    {
      entity: "companies",
      fields: req.queryConfig.fields,
      filters: { id },
    },
    { throwIfKeyNotFound: true },
  )

  res.json({ company })
}
