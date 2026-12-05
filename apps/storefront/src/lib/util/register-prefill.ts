import { HttpTypes } from "@medusajs/types"

export const REGISTER_PREFILL_STORAGE_KEY = "guirui:register_prefill"
export const REGISTER_PREFILL_TTL_MS = 30 * 60 * 1000

export type RegisterAddressPrefill = {
  first_name?: string
  last_name?: string
  company?: string
  address_1: string
  address_2?: string
  city: string
  postal_code?: string
  province?: string
  country_code: string
  phone?: string
}

export type RegisterPrefill = {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
  address?: RegisterAddressPrefill
}

type StoredRegisterPrefill = RegisterPrefill & {
  savedAt: number
}

function clean(value?: string | null): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function buildAddressPrefill(
  address?: HttpTypes.StoreOrderAddress | null
): RegisterAddressPrefill | undefined {
  if (!address) {
    return undefined
  }

  const address1 = clean(address.address_1)
  const city = clean(address.city)
  const countryCode = clean(address.country_code)

  if (!address1 || !city || !countryCode) {
    return undefined
  }

  const result: RegisterAddressPrefill = {
    address_1: address1,
    city,
    country_code: countryCode.toLowerCase(),
  }

  const firstName = clean(address.first_name)
  const lastName = clean(address.last_name)
  const company = clean(address.company)
  const address2 = clean(address.address_2)
  const postalCode = clean(address.postal_code)
  const province = clean(address.province)
  const phone = clean(address.phone)

  if (firstName) result.first_name = firstName
  if (lastName) result.last_name = lastName
  if (company) result.company = company
  if (address2) result.address_2 = address2
  if (postalCode) result.postal_code = postalCode
  if (province) result.province = province
  if (phone) result.phone = phone

  return result
}

export function buildRegisterPrefillFromOrder(
  order: Pick<
    HttpTypes.StoreOrder,
    "email" | "shipping_address" | "billing_address"
  >
): RegisterPrefill | null {
  const firstName =
    clean(order.shipping_address?.first_name) ??
    clean(order.billing_address?.first_name)
  const lastName =
    clean(order.shipping_address?.last_name) ??
    clean(order.billing_address?.last_name)
  const email = clean(order.email)
  const phone =
    clean(order.shipping_address?.phone) ??
    clean(order.billing_address?.phone)
  const address = buildAddressPrefill(order.shipping_address)

  if (!firstName && !lastName && !email && !phone && !address) {
    return null
  }

  const prefill: RegisterPrefill = {}
  if (firstName) prefill.first_name = firstName
  if (lastName) prefill.last_name = lastName
  if (email) prefill.email = email
  if (phone) prefill.phone = phone
  if (address) prefill.address = address

  return prefill
}

export function saveRegisterPrefill(prefill: RegisterPrefill | null): void {
  if (typeof window === "undefined" || !prefill) {
    return
  }

  try {
    const payload: StoredRegisterPrefill = {
      ...prefill,
      savedAt: Date.now(),
    }
    window.sessionStorage.setItem(
      REGISTER_PREFILL_STORAGE_KEY,
      JSON.stringify(payload)
    )
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

export function clearRegisterPrefill(): void {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.sessionStorage.removeItem(REGISTER_PREFILL_STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}

export function loadRegisterPrefill(now = Date.now()): RegisterPrefill | null {
  if (typeof window === "undefined") {
    return null
  }

  try {
    const raw = window.sessionStorage.getItem(REGISTER_PREFILL_STORAGE_KEY)
    if (!raw) {
      return null
    }

    const parsed = JSON.parse(raw) as Partial<StoredRegisterPrefill> | null
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt)
    ) {
      clearRegisterPrefill()
      return null
    }

    const age = now - parsed.savedAt
    if (age < 0 || age > REGISTER_PREFILL_TTL_MS) {
      clearRegisterPrefill()
      return null
    }

    const { savedAt: _savedAt, ...rest } = parsed
    const hasValues =
      Boolean(rest.first_name) ||
      Boolean(rest.last_name) ||
      Boolean(rest.email) ||
      Boolean(rest.phone) ||
      Boolean(rest.address)

    if (!hasValues) {
      clearRegisterPrefill()
      return null
    }

    return rest
  } catch {
    clearRegisterPrefill()
    return null
  }
}
