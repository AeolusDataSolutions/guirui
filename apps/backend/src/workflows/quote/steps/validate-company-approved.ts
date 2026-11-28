import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep } from "@medusajs/framework/workflows-sdk"

export const QUOTE_COMPANY_NOT_APPROVED_MESSAGE =
  "Only approved wholesale companies can request a quote."

/**
 * Looks up the customer's company (customer -> employee -> company) and
 * refuses unless its status is exactly "approved". A customer with no
 * employee, no company or an unknown status is refused too.
 */
export const validateCompanyApprovedStep = createStep(
  "validate-company-approved",
  async function ({ customer_id }: { customer_id: string }, { container }) {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "employee.company.status"],
      filters: { id: customer_id },
    })

    if (customer?.employee?.company?.status !== "approved") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        QUOTE_COMPANY_NOT_APPROVED_MESSAGE,
      )
    }
  },
)
