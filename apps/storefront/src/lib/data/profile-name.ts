import "server-only"

import { sdk } from "@lib/config"
import { normalizeEmail } from "@lib/util/normalize-email"
import type { HttpTypes } from "@medusajs/types"
import { getAuthHeaders } from "./cookies"

type Name = Partial<Pick<HttpTypes.StoreCustomer, "first_name" | "last_name">>

function hasName(person?: Name | null) {
  return Boolean(person?.first_name?.trim() || person?.last_name?.trim())
}

// The order list is scoped to the signed-in customer. Looking up an order by
// its public confirmation URL alone would not establish ownership.
async function shippingName(
  customer: Pick<HttpTypes.StoreCustomer, "email">,
  headers: { authorization: string },
  orderId?: string
) {
  const { orders } = await sdk.store.order.list(
    {
      ...(orderId ? { id: orderId } : { order: "created_at" }),
      limit: 1,
      fields: "id,email,*shipping_address",
    },
    headers
  )
  const order = orders[0]
  const email = normalizeEmail(customer.email)
  if (!email || normalizeEmail(order?.email) !== email) return null
  if (orderId && order.id !== orderId) return null

  const address = order.shipping_address
  if (!address || !hasName(address)) return null
  return {
    first_name: address.first_name?.trim() || undefined,
    last_name: address.last_name?.trim() || undefined,
  }
}

export async function fillPostPurchaseName(token: string, orderId: string) {
  try {
    const headers = { authorization: `Bearer ${token}` }
    const { customer } = await sdk.store.customer.retrieve({}, headers)
    // Never combine a shopper's chosen name with a gift recipient's name.
    if (hasName(customer)) return
    const name = await shippingName(customer, headers, orderId)
    if (name) await sdk.store.customer.update(name, {}, headers)
  } catch {
    // A profile update must never prevent a successful sign-in or order claim.
  }
}

// Existing accounts may have completed sign-up before the name was saved.
// Prefill the editor without writing to the account on a page view.
export async function profileName(customer: HttpTypes.StoreCustomer): Promise<Name> {
  if (hasName(customer)) return customer
  const address = customer.addresses?.find((address) => address.is_default_shipping)
  if (address && hasName(address)) return address

  const headers = await getAuthHeaders()
  if (!headers.authorization) return customer
  const name = await shippingName(customer, { authorization: headers.authorization })
    .catch(() => null)
  return name ?? customer
}
