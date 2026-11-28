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

export type SuspendCompanyInput = {
  company_id: string
  suspended_by: string
  reason?: string
}

/** Suspends an approved company and takes its employees out of the wholesale group. */
export const suspendCompanyWorkflow = createWorkflow(
  "suspend-company",
  function (input: SuspendCompanyInput) {
    assertCompanyTransitionStep({
      company_id: input.company_id,
      to: "suspended",
    })

    const update = transform({ input }, ({ input }) => ({
      id: input.company_id,
      status: "suspended" as const,
      ...(input.reason !== undefined && { notes: input.reason }),
    }))
    const company = updateCompaniesWorkflow.runAsStep({ input: update })

    syncCompanyGroupMembership(
      transform({ input }, ({ input }) => input.company_id),
      "remove",
    )
    emitCompanyEvent(
      WholesaleEvents.Suspended,
      transform({ input }, ({ input }) => input.company_id),
      input.reason,
    )

    return new WorkflowResponse(
      transform({ company }, ({ company }) => company as unknown as ModuleCompany),
    )
  },
)
