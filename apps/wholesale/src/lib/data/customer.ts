"use server"

import { sdk } from "@/lib/config"
import medusaError from "@/lib/util/medusa-error"
import { canSeeCatalog, inCountry, safeReturnPath } from "@/lib/util/catalog-access"
import {
  buildCustomerAddressFromCompany,
  shouldSeedCompanyAddress,
} from "@/lib/util/company-address"
import { companyAccess } from "@/lib/util/company-status"
import type { StoreCompanyResponse } from "@/types"
import type { B2BCustomer } from "@/types/global"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import { retrieveCart, updateCart } from "./cart"
import {
  getAuthHeaders,
  getCacheTag,
  getCartId,
  removeAuthToken,
  removeCartId,
  setAuthToken,
} from "./cookies"

export const retrieveCustomer = async (): Promise<B2BCustomer | null> => {
  const authHeaders = await getAuthHeaders()

  if (!("authorization" in authHeaders)) return null

  const result = await sdk.client
    .fetch<{ customer: B2BCustomer }>("/store/customers/me", {
      method: "GET",
      query: { fields: "*employee,*orders" },
      headers: authHeaders,
      cache: "no-store",
    })
    .catch(() => null)

  const customer = result?.customer
  if (!customer) return null

  const employee = customer.employee
  if (!employee?.company_id || employee.company?.status) return customer

  // Some backend versions only expand the immediate employee link on /me.
  const company = await sdk.client
    .fetch<StoreCompanyResponse>(`/store/companies/${employee.company_id}`, {
      query: { fields: "id,name,country,currency_code,status,tax_exempt" },
      headers: authHeaders,
      cache: "no-store",
    })
    .then((response) => response.company)
    .catch(() => employee.company)

  return { ...customer, employee: { ...employee, company } }
}

/**
 * Seeds the company's application street address once as the customer's
 * default shipping address if they currently have no saved addresses.
 * Safe to call during Server Component render (no revalidateTag).
 */
export const ensureCompanyShippingAddress = async (
  customer: B2BCustomer
): Promise<B2BCustomer> => {
  if ((customer.addresses?.length ?? 0) > 0) return customer
  if (customer.metadata?.company_address_seeded) return customer

  const companyId = customer.employee?.company_id
  if (!companyId) return customer

  const authHeaders = await getAuthHeaders()
  if (!("authorization" in authHeaders)) return customer

  const company = await sdk.client
    .fetch<StoreCompanyResponse>(`/store/companies/${companyId}`, {
      query: { fields: "id,name,address,city,state,zip,country,phone" },
      headers: authHeaders,
      cache: "no-store",
    })
    .then((response) => response.company)
    .catch(() => null)

  if (!shouldSeedCompanyAddress(customer, company)) return customer

  const payload = buildCustomerAddressFromCompany(customer, company)
  if (!payload) return customer

  try {
    const { customer: saved } = await sdk.store.customer.createAddress(
      payload,
      { fields: "*addresses" },
      authHeaders
    )
    await sdk.store.customer.update(
      {
        metadata: {
          ...(customer.metadata ?? {}),
          company_address_seeded: true,
        },
      },
      {},
      authHeaders
    )
    // A second GET during this render can return the pre-seed customer.
    return { ...customer, addresses: saved.addresses }
  } catch {
    return customer
  }
}

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const updateRes = await sdk.store.customer
    .update(body, {}, headers)
    .then(({ customer }) => customer)
    .catch(medusaError)

  const cacheTag = await getCacheTag("customers")
  revalidateTag(cacheTag, { expire: 0 })

  return updateRes
}

export async function login(
  countryCode: string,
  _currentState: "failed" | null,
  formData: FormData
): Promise<"failed" | null> {
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const token = await sdk.auth
    .login("customer", "emailpass", { email, password })
    .catch(() => null)

  if (typeof token !== "string") return "failed"

  await setAuthToken(token)
  await revalidateAccountSession()

  const customer = await retrieveCustomer()
  if (!customer) {
    await removeAuthToken()
    return "failed"
  }

  const country = customer.employee?.company?.country ?? countryCode
  const destination = country === "ca" ? "/ca" : "/us"
  const access = companyAccess(customer)

  if (access === "no_company") redirect(`${destination}/apply`)

  if (access === "approved" && (await getCartId())) {
    try {
      await transferCart()
      const cart = await retrieveCart()
      if (cart && customer.employee?.company_id) {
        await updateCart({
          metadata: {
            ...cart.metadata,
            company_id: customer.employee.company_id,
          },
        })
      }
    } catch {
      // A cart transfer failure does not undo a successful login.
    }
  }

  const next = safeReturnPath(formData.get("next"))
  redirect(
    next && canSeeCatalog(access)
      ? inCountry(next, destination.slice(1))
      : `${destination}/account`
  )
}

export async function signout(countryCode: string) {
  await sdk.auth.logout()
  await removeAuthToken()
  await removeCartId()
  await revalidateAccountSession()
  redirect(countryCode === "ca" ? "/ca/account" : "/us/account")
}

export async function revalidateAccountSession() {
  const tags = await Promise.all([
    getCacheTag("customers"),
    getCacheTag("carts"),
  ])
  for (const tag of tags) {
    if (tag) revalidateTag(tag, { expire: 0 })
  }
}

export async function transferCart() {
  const cartId = await getCartId()

  if (!cartId) {
    return
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart.transferCart(cartId, {}, headers)

  const cartCacheTag = await getCacheTag("carts")

  revalidateTag(cartCacheTag, { expire: 0 })
}

export const addCustomerAddress = async (
  _currentState: unknown,
  formData: FormData
): Promise<any> => {
  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: formData.get("company") as string,
    address_1: formData.get("address_1") as string,
    address_2: formData.get("address_2") as string,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
    phone: formData.get("phone") as string,
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .createAddress(address, {}, headers)
    .then(async () => {
      const cacheTag = await getCacheTag("customers")
      revalidateTag(cacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const deleteCustomerAddress = async (
  addressId: string
): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.customer
    .deleteAddress(addressId, headers)
    .then(async () => {
      const cacheTag = await getCacheTag("customers")
      revalidateTag(cacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const addressId = currentState.addressId as string

  const address = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    company: formData.get("company") as string,
    address_1: formData.get("address_1") as string,
    address_2: formData.get("address_2") as string,
    city: formData.get("city") as string,
    postal_code: formData.get("postal_code") as string,
    province: formData.get("province") as string,
    country_code: formData.get("country_code") as string,
    phone: formData.get("phone") as string,
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .updateAddress(addressId, address, {}, headers)
    .then(async () => {
      const cacheTag = await getCacheTag("customers")
      revalidateTag(cacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}
