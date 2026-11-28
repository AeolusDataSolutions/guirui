import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { COMPANY_MODULE } from "../../../modules/company"
import type { ICompanyModuleService, ModuleCompany } from "../../../types"

export type ResolvedApplicant = {
  customer_id: string | null
  customer_email: string | null
  /** The company the customer already belongs to, when they applied before. */
  company: ModuleCompany | null
}

/**
 * Works out who is applying. A signed-in customer comes with an id. An
 * identity that submitted before has a customer on its app metadata even when
 * the token in hand predates it, so a resubmit finds the first application
 * instead of failing on the duplicate customer.
 */
export const resolveApplicantStep = createStep(
  "resolve-applicant",
  async (
    input: {
      auth_identity_id: string
      customer_id?: string | null
      submitted_email: string
    },
    { container },
  ) => {
    let customerId = input.customer_id || null

    if (!customerId) {
      const identity = await container
        .resolve(Modules.AUTH)
        .retrieveAuthIdentity(input.auth_identity_id, {
          relations: ["provider_identities"],
        })
      const fromIdentity = identity.app_metadata?.customer_id
      customerId = typeof fromIdentity === "string" ? fromIdentity : null

      if (!customerId) {
        const email = identity.provider_identities
          ?.find(({ provider }) => provider === "emailpass")
          ?.entity_id.trim()
        const submittedEmail = input.submitted_email.trim().toLowerCase()
        if (!email || email.toLowerCase() !== submittedEmail) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "The email must match the account you signed up with.",
          )
        }
        return new StepResponse<ResolvedApplicant>({
          customer_id: null,
          customer_email: email,
          company: null,
        })
      }
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "employee.company_id"],
      filters: { id: customerId },
    })
    if (!customer) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Customer account not found",
      )
    }

    const companyId = customer.employee?.company_id
    const company = companyId
      ? await container
          .resolve<ICompanyModuleService>(COMPANY_MODULE)
          .retrieveCompany(companyId)
      : null

    return new StepResponse<ResolvedApplicant>({
      customer_id: customer.id,
      customer_email: customer.email,
      company,
    })
  },
)
