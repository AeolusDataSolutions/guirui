export type CompanyAccess =
  | "anonymous"
  | "no_company"
  | "pending"
  | "approved"
  | "rejected"
  | "suspended"

export function companyAccess(
  customer: {
    employee?: {
      company?: { status?: string } | null
      company_id?: string
    } | null
  } | null
): CompanyAccess {
  if (!customer) return "anonymous"

  const company = customer.employee?.company
  if (!company) return customer.employee?.company_id ? "pending" : "no_company"

  const { status } = company
  if (
    status === "approved" ||
    status === "rejected" ||
    status === "suspended"
  ) {
    return status
  }

  return "pending"
}
