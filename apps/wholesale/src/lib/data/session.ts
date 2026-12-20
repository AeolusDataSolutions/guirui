"use server"

import { retrieveCart } from "@/lib/data/cart"
import { retrieveCartCustomer } from "@/lib/data/customer"
import { B2BCart, B2BCustomer } from "@/types/global"

export type StorefrontSession = {
  customer: B2BCustomer | null
  cart: B2BCart | null
}

export const retrieveSession = async (): Promise<StorefrontSession> => {
  const [customer, cart] = await Promise.all([
    retrieveCartCustomer().catch(() => null),
    retrieveCart(),
  ])

  return { customer, cart }
}
