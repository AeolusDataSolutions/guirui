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

export type ApproveCompanyInput = {
  company_id: string
  approved_by: string
  tax_exempt?: boolean
  notes?: string
}

/**
 * Approves a pending, suspended or rejected company and puts every employee
 * in the shared wholesale group, which is what unlocks the wholesale prices.
 */
export const approveCompanyWorkflow = createWorkflow(
  "approve-company",
  function (input: ApproveCompanyInput) {
    assertCompanyTransitionStep({
      company_id: input.company_id,
      to: "approved",
    })

    const update = transform({ input }, ({ input }) => ({
      id: input.company_id,
      status: "approved" as const,
      approved_at: new Date(),
      approved_by: input.approved_by,
      ...(input.tax_exempt !== undefined && { tax_exempt: input.tax_exempt }),
      ...(input.notes !== undefined && { notes: input.notes }),
    }))
    const company = updateCompaniesWorkflow.runAsStep({ input: update })

    syncCompanyGroupMembership(
      transform({ input }, ({ input }) => input.company_id),
      "add",
    )
    emitCompanyEvent(
      WholesaleEvents.Approved,
      transform({ input }, ({ input }) => input.company_id),
    )

    return new WorkflowResponse(
      transform({ company }, ({ company }) => company as unknown as ModuleCompany),
    )
  },
)
