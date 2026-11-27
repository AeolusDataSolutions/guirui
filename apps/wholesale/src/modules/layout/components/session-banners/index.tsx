"use client"

import { useSession } from "@/lib/context/session-context"
import CartMismatchBanner from "@/modules/layout/components/cart-mismatch-banner"

export const SessionCartMismatchBanner = () => {
  const { customer, cart } = useSession()

  return customer && cart ? (
    <CartMismatchBanner customer={customer} cart={cart} />
  ) : null
}
