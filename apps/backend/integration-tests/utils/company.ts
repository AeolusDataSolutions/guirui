import type { MedusaContainer } from "@medusajs/framework/types"
import type { ModuleCompany, ModuleCreateCompany } from "../../src/types"
import { registerCompanyWorkflow } from "../../src/workflows/company/workflows/register-company"

const DEFAULT_COMPANY: ModuleCreateCompany = {
  name: "Test Company",
  email: "test@company.com",
  phone: "1234567890",
  address: "123 Test St",
  city: "Test City",
  state: "Test State",
  zip: "12345",
  country: "Test Country",
  logo_url: "http://test.com/logo.png",
  currency_code: "USD",
  spending_limit_reset_frequency: null,
}

/**
 * Creates a company with the customer as its admin employee. Stands in for
 * the starter's POST /store/companies, which this repo does not expose.
 */
export const createCompanyForCustomer = async ({
  container,
  customerId,
  data = {},
}: {
  container: MedusaContainer
  customerId: string
  data?: Partial<ModuleCreateCompany>
}): Promise<ModuleCompany> => {
  const { result } = await registerCompanyWorkflow(container).run({
    input: { company: { ...DEFAULT_COMPANY, ...data }, customerId },
  })

  return result.companies[0]
}
