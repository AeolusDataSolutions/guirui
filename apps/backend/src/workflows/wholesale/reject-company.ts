import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import type { ModuleCompany } from "../../types"
import { updateCompaniesWorkflow } from "../company/workflows/update-companies"
import { WholesaleEvents } from "../../utils/wholesale"
import { emitCompanyDecision } from "./company-transition"
import { assertCompanyTransitionStep } from "./steps/set-company-status"
import { syncCompanyGroupMembership } from "./sync-company-group"

export type RejectCompanyInput = {
  company_id: string
  rejected_by: string
  reason?: string
}

/**
 * Rejects a company. Removes its employees from the wholesale group, which
 * does nothing for one that was never approved. The reason goes to `notes`.
 */
export const rejectCompanyWorkflow = createWorkflow(
  "reject-company",
  function (input: RejectCompanyInput) {
    assertCompanyTransitionStep({
      company_id: input.company_id,
      to: "rejected",
    })

    const update = transform({ input }, ({ input }) => ({
      id: input.company_id,
      status: "rejected" as const,
      rejected_at: new Date(),
      ...(input.reason !== undefined && { notes: input.reason }),
    }))
    const company = updateCompaniesWorkflow.runAsStep({ input: update })

    syncCompanyGroupMembership(
      transform({ input }, ({ input }) => input.company_id),
      "remove",
    )
    emitCompanyDecision(
      WholesaleEvents.Rejected,
      company,
      "rejected",
      input.reason,
    )

    return new WorkflowResponse(
      transform({ company }, ({ company }) => company as unknown as ModuleCompany),
    )
  },
)
