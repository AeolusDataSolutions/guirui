"use client"

import { companyAccess } from "@/lib/util/company-status"
import { useSession } from "@/lib/context/session-context"
import CartMismatchBanner from "@/modules/layout/components/cart-mismatch-banner"

export const SessionCartMismatchBanner = () => {
  const { customer, cart } = useSession()

  return customer && cart && companyAccess(customer) === "approved" ? (
    <CartMismatchBanner customer={customer} cart={cart} />
  ) : null
}
