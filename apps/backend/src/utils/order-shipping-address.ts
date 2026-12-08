import type { CreateCustomerAddressDTO } from "@medusajs/framework/types"

export type OrderShippingAddressFields = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
  is_default_shipping?: boolean | null
}

const MATCH_KEYS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "country_code",
] as const

function normalizeField(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? ""
}

function trimmed(value: string | null | undefined): string | undefined {
  const next = value?.trim()
  return next ? next : undefined
}

/**
 * Compares two shipping addresses ignoring leading/trailing whitespace, case,
 * null-vs-empty differences, and phone formatting differences.
 */
export function isSameShippingAddress(
  a: OrderShippingAddressFields,
  b: OrderShippingAddressFields,
): boolean {
  return MATCH_KEYS.every(
    (key) => normalizeField(a[key]) === normalizeField(b[key]),
  )
}

/**
 * Builds a CreateCustomerAddressDTO from a completed order's shipping address
 * if it is non-empty and not already present in the customer's address book.
 */
export function buildCustomerAddressFromOrder({
  customerId,
  shippingAddress,
  existingAddresses,
}: {
  customerId: string | null | undefined
  shippingAddress: OrderShippingAddressFields | null | undefined
  existingAddresses: readonly OrderShippingAddressFields[]
}): CreateCustomerAddressDTO | null {
  const resolvedCustomerId = trimmed(customerId)
  const address1 = trimmed(shippingAddress?.address_1)
  if (!resolvedCustomerId || !address1 || !shippingAddress) {
    return null
  }

  if (
    existingAddresses.some((existing) =>
      isSameShippingAddress(existing, shippingAddress),
    )
  ) {
    return null
  }

  const hasDefaultShipping = existingAddresses.some((address) =>
    Boolean(address.is_default_shipping),
  )

  return {
    customer_id: resolvedCustomerId,
    first_name: trimmed(shippingAddress.first_name),
    last_name: trimmed(shippingAddress.last_name),
    company: trimmed(shippingAddress.company),
    address_1: address1,
    address_2: trimmed(shippingAddress.address_2),
    city: trimmed(shippingAddress.city),
    province: trimmed(shippingAddress.province),
    postal_code: trimmed(shippingAddress.postal_code),
    country_code: shippingAddress.country_code?.trim().toLowerCase() || undefined,
    phone: trimmed(shippingAddress.phone),
    is_default_shipping: !hasDefaultShipping,
    metadata: { source: "checkout_order" },
  }
}
