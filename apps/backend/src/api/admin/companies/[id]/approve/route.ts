import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { approveCompanyWorkflow } from "../../../../../workflows/wholesale/approve-company"
import type { AdminApproveCompanyType } from "../../validators"

export const POST = async (
  req: AuthenticatedMedusaRequest<AdminApproveCompanyType>,
  res: MedusaResponse,
) => {
  const { id } = req.params

  await approveCompanyWorkflow(req.scope).run({
    input: {
      company_id: id,
      approved_by: req.auth_context.actor_id,
      tax_exempt: req.validatedBody.tax_exempt,
      notes: req.validatedBody.notes,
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
