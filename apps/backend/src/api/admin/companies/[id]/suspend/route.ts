import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { suspendCompanyWorkflow } from "../../../../../workflows/wholesale/suspend-company"
import type { AdminSuspendCompanyType } from "../../validators"

export const POST = async (
  req: AuthenticatedMedusaRequest<AdminSuspendCompanyType>,
  res: MedusaResponse,
) => {
  const { id } = req.params

  await suspendCompanyWorkflow(req.scope).run({
    input: {
      company_id: id,
      suspended_by: req.auth_context.actor_id,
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
