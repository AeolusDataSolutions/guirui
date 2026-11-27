import { linkCustomersToCustomerGroupWorkflow } from "@medusajs/medusa/core-flows"
import {
  transform,
  when,
  type WorkflowData,
} from "@medusajs/framework/workflows-sdk"
import { listCompanyCustomerIdsStep } from "./steps/list-company-customer-ids"
import { resolveWholesaleGroupStep } from "./steps/resolve-wholesale-group"

/**
 * Composes the steps that add every employee of a company to, or remove them
 * from, the shared "Wholesale – approved" group. A company with no employees
 * is a no-op, so reject and suspend work on one. Call it once per workflow.
 */
export function syncCompanyGroupMembership(
  companyId: WorkflowData<string>,
  action: "add" | "remove",
) {
  const customerIds = listCompanyCustomerIdsStep({ company_id: companyId })

  when(
    "company-has-customers",
    { customerIds },
    ({ customerIds }) => customerIds.length > 0,
  ).then(() => {
    const groupId = resolveWholesaleGroupStep()
    const linkInput = transform({ groupId, customerIds }, (data) => ({
      id: data.groupId,
      [action]: data.customerIds,
    }))
    linkCustomersToCustomerGroupWorkflow.runAsStep({ input: linkInput })
  })
}
