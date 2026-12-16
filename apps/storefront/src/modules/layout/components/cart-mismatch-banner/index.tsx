"use client"

import { transferCart } from "@lib/data/customer"
import { ExclamationCircleSolid } from "@medusajs/icons"
import { StoreCart, StoreCustomer } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

function CartMismatchBanner(props: {
  customer: StoreCustomer
  cart: StoreCart
}) {
  const { customer, cart } = props
  const router = useRouter()
  const [isPending, setIsPending] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [actionText, setActionText] = useState("Run transfer again")
  const attemptedCartIdRef = useRef<string | null>(null)

  const needsTransfer =
    Boolean(customer) && !cart.customer_id && (cart.items?.length ?? 0) > 0

  useEffect(() => {
    if (!needsTransfer || attemptedCartIdRef.current === cart.id) {
      return
    }
    attemptedCartIdRef.current = cart.id

    let cancelled = false
    transferCart()
      .then(() => {
        if (!cancelled) {
          router.refresh()
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasError(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [needsTransfer, cart.id, router])

  if (!needsTransfer || !hasError) {
    return null
  }

  const handleSubmit = async () => {
    try {
      setIsPending(true)
      setActionText("Transferring...")

      await transferCart()
      setHasError(false)
      router.refresh()
    } catch {
      setActionText("Run transfer again")
      setIsPending(false)
    }
  }

  return (
    <div className="flex items-center justify-center border-b border-mist bg-paper-deep px-4 py-2 text-center text-storefront-small text-ink">
      <div className="flex flex-col small:flex-row small:gap-2 gap-1 items-center">
        <span className="flex items-center gap-1">
          <ExclamationCircleSolid className="inline" />
          Something went wrong when we tried to transfer your cart
        </span>

        <span className="hidden small:inline" aria-hidden="true">
          ·
        </span>

        <Button
          variant="transparent"
          className="bg-transparent p-0 text-ink underline underline-offset-4 hover:bg-transparent hover:text-matcha active:bg-transparent focus:bg-transparent disabled:text-ink-muted"
          size="small"
          disabled={isPending}
          onClick={handleSubmit}
        >
          {actionText}
        </Button>
      </div>
    </div>
  )
}

export default CartMismatchBanner
