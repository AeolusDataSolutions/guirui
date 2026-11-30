"use client"

import { transferCart } from "@/lib/data/customer"
import { ExclamationCircleSolid } from "@medusajs/icons"
import Button from "@/modules/common/components/button"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { B2BCart, B2BCustomer } from "@/types/global"

function CartMismatchBanner(props: { customer: B2BCustomer; cart: B2BCart }) {
  const { customer, cart } = props
  const [isPending, setIsPending] = useState(false)
  const t = useTranslations("Layout")

  if (!customer || !!cart.customer_id) {
    return
  }

  const handleSubmit = async () => {
    try {
      setIsPending(true)

      await transferCart()
    } catch {
      setIsPending(false)
    }
  }

  return (
    <div className="flex items-center justify-center border-b border-mist bg-paper-deep px-4 py-2 text-center text-storefront-small">
      <div className="flex flex-col small:flex-row small:gap-2 gap-1 items-center">
        <span className="flex items-center gap-1">
          <ExclamationCircleSolid className="inline" />
          {t("cartNotConnected")}
        </span>

        <span className="hidden small:inline" aria-hidden="true">·</span>

        <Button
          variant="transparent"
          className="underline underline-offset-4 hover:text-matcha"
          size="small"
          disabled={isPending}
          onClick={handleSubmit}
        >
          {t(isPending ? "connectingCart" : "connectCart")}
        </Button>
      </div>
    </div>
  )
}

export default CartMismatchBanner
