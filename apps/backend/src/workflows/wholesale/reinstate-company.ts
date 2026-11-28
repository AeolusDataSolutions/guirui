import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import type { ModuleCompany } from "../../types"
import { updateCompaniesWorkflow } from "../company/workflows/update-companies"
import { WholesaleEvents } from "../../utils/wholesale"
import { emitCompanyEvent } from "./company-transition"
import { assertCompanyTransitionStep } from "./steps/set-company-status"
import { syncCompanyGroupMembership } from "./sync-company-group"

export type ReinstateCompanyInput = {
  company_id: string
  reinstated_by: string
}

/**
 * Brings a suspended company back to approved and restores the group
 * membership. Only a suspended company can be reinstated: a pending or
 * rejected one goes through approve.
 */
export const reinstateCompanyWorkflow = createWorkflow(
  "reinstate-company",
  function (input: ReinstateCompanyInput) {
    assertCompanyTransitionStep({
      company_id: input.company_id,
      to: "approved",
      requiredFrom: "suspended",
    })

    const update = transform({ input }, ({ input }) => ({
      id: input.company_id,
      status: "approved" as const,
    }))
    const company = updateCompaniesWorkflow.runAsStep({ input: update })

    syncCompanyGroupMembership(
      transform({ input }, ({ input }) => input.company_id),
      "add",
    )
    emitCompanyEvent(
      WholesaleEvents.Reinstated,
      transform({ input }, ({ input }) => input.company_id),
    )

    return new WorkflowResponse(
      transform({ company }, ({ company }) => company as unknown as ModuleCompany),
    )
  },
)
