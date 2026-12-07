import type { CreateCustomerAddressDTO } from "@medusajs/framework/types"

export type CompanyShippingAddressInput = {
  customerId: string
  customer: {
    first_name: string
    last_name?: string | null
    phone?: string | null
  }
  company: {
    name?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    phone?: string | null
  }
}

/**
 * Builds the default customer shipping address from a wholesale company's
 * submitted street address, or returns null when no street address was given.
 */
export function buildCompanyShippingAddress(
  input: CompanyShippingAddressInput,
): CreateCustomerAddressDTO | null {
  const address1 = input.company.address?.trim()
  if (!address1) return null

  const rawCountry = input.company.country?.trim().toLowerCase()
  const countryCode = rawCountry || "us"

  return {
    customer_id: input.customerId,
    first_name: input.customer.first_name.trim(),
    last_name: input.customer.last_name?.trim() || undefined,
    company: input.company.name?.trim() || undefined,
    address_1: address1,
    city: input.company.city?.trim() || undefined,
    province: input.company.state?.trim() || undefined,
    postal_code: input.company.zip?.trim() || undefined,
    country_code: countryCode,
    phone:
      input.company.phone?.trim() ||
      input.customer.phone?.trim() ||
      undefined,
    is_default_shipping: true,
    metadata: { source: "company_application" },
  }
}
