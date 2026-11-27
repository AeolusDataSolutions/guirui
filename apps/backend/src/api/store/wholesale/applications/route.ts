import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { decodeResaleCertificate } from "../../../../utils/resale-certificate-input"
import { submitWholesaleApplicationWorkflow } from "../../../../workflows/wholesale/submit-wholesale-application"
import { storeSafeCompanyColumns } from "../../companies/query-config"
import type { StoreWholesaleApplicationType } from "./validators"

/**
 * Submits a wholesale application. Works for a signed-in customer and for a
 * freshly registered identity that has no customer record yet. Answers with
 * the buyer-safe company fields only.
 */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreWholesaleApplicationType>,
  res: MedusaResponse,
) => {
  const body = req.validatedBody

  // Refuse a bad certificate before anything is created. Errors thrown inside a
  // workflow surface as 500, a MedusaError thrown here is a 400.
  if (body.resale_certificate) {
    decodeResaleCertificate(body.resale_certificate)
  }

  const { result } = await submitWholesaleApplicationWorkflow(req.scope).run({
    input: {
      auth_identity_id: req.auth_context.auth_identity_id as string,
      customer_id: req.auth_context.actor_id || undefined,
      customer: body.customer,
      company: body.company,
      resale_certificate: body.resale_certificate,
    },
  })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [company],
  } = await query.graph(
    {
      entity: "companies",
      fields: storeSafeCompanyColumns,
      filters: { id: result.company.id },
    },
    { throwIfKeyNotFound: true },
  )

  res.status(201).json({ company })
}
