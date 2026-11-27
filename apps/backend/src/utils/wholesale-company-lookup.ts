import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ApplicantInput, CompanyInput } from "./wholesale-events"

export type CompanyWithApplicant = {
  company: CompanyInput
  applicant: ApplicantInput
}

/**
 * Loads a company and the customer who applied for it (its first employee with
 * an email). Returns null when either is missing.
 */
export async function loadCompanyWithApplicant(
  container: MedusaContainer,
  companyId: string,
): Promise<CompanyWithApplicant | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [company],
  } = await query.graph({
    entity: "company",
    fields: [
      "id",
      "name",
      "business_type",
      "country",
      "website_or_social",
      "expected_monthly_volume",
      "notes",
      "employees.customer.email",
      "employees.customer.first_name",
      "employees.customer.last_name",
      "employees.customer.phone",
    ],
    filters: { id: companyId },
  })
  if (!company) {
    return null
  }
  const customer = (company.employees ?? [])
    .map((employee) => employee?.customer)
    .find((candidate) => Boolean(candidate?.email))
  if (!customer?.email) {
    return null
  }
  return {
    company: company as CompanyInput,
    applicant: {
      email: customer.email,
      first_name: customer.first_name,
      last_name: customer.last_name,
      phone: customer.phone,
    },
  }
}
