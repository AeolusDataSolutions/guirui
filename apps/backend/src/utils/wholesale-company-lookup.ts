import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ApplicantInput, CompanyInput } from "./wholesale-events"

export type CompanyWithApplicant = {
  company: CompanyInput & { approved_at?: Date | string | null; rejected_at?: Date | string | null }
  applicant: ApplicantInput
}

/** Normalize persisted timestamps without allowing invalid or missing dates. */
export function decisionTimestamp(value: unknown): string | undefined {
  if (!(value instanceof Date) && (typeof value !== "string" || !value.trim())) return undefined
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined
}

/**
 * Loads a company and the customer who applied for it (its first employee with
 * an email). Returns null when either is missing.
 */
export async function loadCompanyWithApplicant(
  container: MedusaContainer,
  companyId: string,
  includeNotes = false,
): Promise<CompanyWithApplicant | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [company],
  } = await query.graph({
    entity: "company",
    fields: [
      "id",
      "status",
      "approved_at",
      "rejected_at",
      ...(includeNotes ? ["notes"] : []),
      "name",
      "business_type",
      "inquiry_types",
      "country",
      "website_or_social",
      "expected_monthly_volume",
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
