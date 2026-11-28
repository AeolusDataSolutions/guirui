import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/** Customer ids of every employee of the company. Empty for a company with no employees. */
export const listCompanyCustomerIdsStep = createStep(
  "list-company-customer-ids",
  async (input: { company_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [company],
    } = await query.graph(
      {
        entity: "companies",
        filters: { id: input.company_id },
        fields: ["id", "employees.customer.id"],
      },
      { throwIfKeyNotFound: true },
    )

    const ids = (company.employees ?? [])
      .map((employee) => employee?.customer?.id)
      .filter((id): id is string => Boolean(id))

    return new StepResponse([...new Set(ids)])
  },
)
