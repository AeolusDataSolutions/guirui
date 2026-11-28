import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { reinstateCompanyWorkflow } from "../../../../../workflows/wholesale/reinstate-company"
import type { AdminReinstateCompanyType } from "../../validators"

export const POST = async (
  req: AuthenticatedMedusaRequest<AdminReinstateCompanyType>,
  res: MedusaResponse,
) => {
  const { id } = req.params

  await reinstateCompanyWorkflow(req.scope).run({
    input: {
      company_id: id,
      reinstated_by: req.auth_context.actor_id,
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
