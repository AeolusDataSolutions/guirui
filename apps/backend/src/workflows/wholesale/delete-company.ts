import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { deleteCompaniesWorkflow } from "../company/workflows/delete-companies"
import { syncCompanyGroupMembership } from "./sync-company-group"

/**
 * Deletes a company. Its employees leave the shared wholesale group first,
 * otherwise they would keep wholesale prices with no company behind them.
 */
export const deleteCompanyWorkflow = createWorkflow(
  "delete-company",
  function (input: { company_id: string }) {
    syncCompanyGroupMembership(
      transform({ input }, ({ input }) => input.company_id),
      "remove",
    )
    deleteCompaniesWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ id: input.company_id })),
    })

    return new WorkflowResponse(undefined)
  },
)
