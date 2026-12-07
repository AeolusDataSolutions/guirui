import type { B2BCustomer, ModuleCompany } from "@/types"
import type { HttpTypes } from "@medusajs/types"

type CompanyAddressSource = Pick<
  Partial<ModuleCompany>,
  "name" | "address" | "city" | "state" | "zip" | "country" | "phone"
>

export function buildCustomerAddressFromCompany(
  customer: Pick<B2BCustomer, "first_name" | "last_name" | "phone">,
  company: CompanyAddressSource | null | undefined
): HttpTypes.StoreCreateCustomerAddress | null {
  const address1 = company?.address?.trim()
  if (!address1) return null

  const countryCode = company?.country?.trim().toLowerCase() || "us"

  return {
    first_name: customer.first_name?.trim() || "",
    last_name: customer.last_name?.trim() || "",
    company: company?.name?.trim() || "",
    address_1: address1,
    address_2: "",
    city: company?.city?.trim() || "",
    province: company?.state?.trim() || "",
    postal_code: company?.zip?.trim() || "",
    country_code: countryCode,
    phone: company?.phone?.trim() || customer.phone?.trim() || "",
    is_default_shipping: true,
    metadata: { source: "company_application" },
  }
}

export function shouldSeedCompanyAddress(
  customer: Pick<B2BCustomer, "addresses" | "metadata">,
  company: CompanyAddressSource | null | undefined
): boolean {
  if ((customer.addresses?.length ?? 0) > 0) return false
  if (customer.metadata?.company_address_seeded) return false
  return Boolean(company?.address?.trim())
}
