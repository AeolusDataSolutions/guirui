import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { COMPANY_MODULE } from "../../src/modules/company"
import {
  applyForWholesale,
  registerBuyer,
  type WholesaleWorld,
} from "./wholesale-world"

type Config = { headers: Record<string, string> }

export type Applicant = {
  customerId: string
  companyId: string
  token: string
  email: string
  /** Wholesale key plus the buyer's bearer token. */
  headers: Config
}

/** Registers a buyer through the wholesale key and submits an application. */
export async function createApplicant({
  api,
  world,
  email,
}: {
  api: any
  world: WholesaleWorld
  email: string
}): Promise<Applicant> {
  const { customerId, token } = await registerBuyer({
    api,
    headers: world.wholesale.headers,
    email,
  })
  const res = await applyForWholesale({
    api,
    headers: world.wholesale.headers,
    token,
    email,
  })
  return {
    customerId,
    companyId: res.data.company.id,
    token,
    email,
    headers: {
      headers: {
        ...world.wholesale.headers.headers,
        Authorization: `Bearer ${token}`,
      },
    },
  }
}

/** Group ids the customer currently belongs to. */
export async function groupIdsOf(
  container: MedusaContainer,
  customerId: string,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "groups.id"],
    filters: { id: customerId },
  })
  return (customer?.groups ?? []).map((group) => group!.id)
}

/**
 * Gives an existing customer an employee record in a company with the given
 * status, straight through the company module. For specs of ported features
 * (quotes) that need a customer who belongs to a company but do not exercise
 * the application flow, which costs auth requests.
 */
export async function seedCompanyMember(
  container: MedusaContainer,
  customerId: string,
  status: "pending" | "approved" | "rejected" | "suspended" = "approved",
): Promise<{ companyId: string }> {
  const service = container.resolve<any>(COMPANY_MODULE)
  const company = await service.createCompanies({
    name: `Seeded company ${customerId}`,
    email: `${customerId}@seeded.example.com`,
    status,
  })
  const employee = await service.createEmployees({
    company_id: company.id,
    is_admin: true,
    spending_limit: 0,
  })
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [COMPANY_MODULE]: { employee_id: employee.id },
    [Modules.CUSTOMER]: { customer_id: customerId },
  })
  return { companyId: company.id }
}
