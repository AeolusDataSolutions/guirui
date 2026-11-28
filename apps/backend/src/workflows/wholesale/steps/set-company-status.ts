import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { COMPANY_MODULE } from "../../../modules/company"
import type { ICompanyModuleService } from "../../../types"
import { canTransition } from "../../../utils/company-status"
import type { CompanyStatus } from "../../../utils/wholesale"

/**
 * Refuses a status change the transition table does not allow. `requiredFrom`
 * narrows it further for actions that only make sense from one status, such
 * as reinstate, which is only for a suspended company. Returns the current
 * status. Writes nothing, so it has no compensation. The update itself runs
 * through updateCompaniesWorkflow, which restores the previous values.
 */
export const assertCompanyTransitionStep = createStep(
  "assert-company-transition",
  async (
    input: {
      company_id: string
      to: CompanyStatus
      requiredFrom?: CompanyStatus
    },
    { container },
  ) => {
    const service = container.resolve<ICompanyModuleService>(COMPANY_MODULE)
    const company = await service.retrieveCompany(input.company_id)
    const from = company.status as CompanyStatus

    if (input.requiredFrom && from !== input.requiredFrom) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Only a ${input.requiredFrom} company can be changed to ${input.to}. This company is ${from}.`,
      )
    }
    if (!canTransition(from, input.to)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `A ${from} company cannot be changed to ${input.to}.`,
      )
    }
    return new StepResponse(from)
  },
)
