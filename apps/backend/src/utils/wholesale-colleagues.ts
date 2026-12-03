import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The customer and everyone else at the customer's business. */
export async function businessCustomerIds(
  container: MedusaContainer,
  customerId: string,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.company.employees.customer.id"],
    filters: { id: customerId },
  })
  const colleagues = (customer?.employee?.company?.employees ?? []).flatMap(
    (employee) => (employee?.customer?.id ? [employee.customer.id] : []),
  )
  return [...new Set([customerId, ...colleagues])]
}
