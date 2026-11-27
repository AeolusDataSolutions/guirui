"use client"

import {
  addToCartBulk,
  deleteLineItem,
  emptyCart,
  updateLineItem,
} from "@/lib/data/cart"
import { addToCartEventBus } from "@/lib/data/cart-event-bus"
import { features } from "@/lib/features"
import { ApprovalStatusType } from "@/types/approval"
import { B2BCart } from "@/types/global"
import type {
  StoreCartLineItem,
  StoreProduct,
  StoreProductVariant,
} from "@medusajs/types"
import { toast } from "@medusajs/ui"
import { useParams } from "next/navigation"
import type { PropsWithChildren } from "react"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useTransition,
} from "react"

export type AddToCartEventPayload = {
  lineItems: {
    productVariant: StoreProductVariant & {
      product: StoreProduct
    }
    quantity: number
  }[]
  regionId: string
}

const CartContext = createContext<
  | {
      cart: B2BCart | null
      handleDeleteItem: (lineItem: string) => Promise<void>
      handleUpdateCartQuantity: (
        lineItem: string,
        newQuantity: number
      ) => Promise<void>
      handleEmptyCart: () => Promise<void>
      isUpdatingCart: boolean
    }
  | undefined
>(undefined)

export function CartProvider({
  cart,
  onCartUpdated,
  children,
}: PropsWithChildren<{
  cart: B2BCart | null
  onCartUpdated?: () => Promise<void>
}>) {
  const { countryCode } = useParams<{ countryCode: string }>()

  const [optimisticCart, setOptimisticCart] = useOptimistic<B2BCart | null>(
    cart
  )

  const [isUpdatingCart, startTransition] = useTransition()

  const handleOptimisticAddToCart = useCallback(
    async (payload: AddToCartEventPayload) => {
      if (
        features.approvals &&
        cart?.approvals?.some(
          (approval) => approval.status === ApprovalStatusType.PENDING
        )
      ) {
        toast.error("Cart is locked for approval.")
        return
      }

      startTransition(async () => {
        setOptimisticCart((prev) => {
          if (!prev) return prev

          const items = prev.items ?? []

          const lineItems = payload.lineItems

          const newItems: StoreCartLineItem[] = [...items]

          for (const lineItem of lineItems) {
            const existingItemIndex = newItems.findIndex(
              ({ variant }) => variant?.id === lineItem.productVariant.id
            )

            if (existingItemIndex > -1) {
              const item = newItems[existingItemIndex]

              newItems[existingItemIndex] = {
                ...item,
                quantity: item.quantity + lineItem.quantity,
                total: (item.total || 0) + lineItem.quantity * item.unit_price,
                original_total:
                  (item.original_total || 0) +
                  lineItem.quantity * item.unit_price,
              }

              continue
            }

            const priceAmount =
              lineItem.productVariant.calculated_price?.calculated_amount || 0

            const newItem: StoreCartLineItem = {
              cart: {
                ...prev,
                promotions: (prev.promotions ?? []).map(
                  ({ id, code, is_automatic }) => ({
                    id,
                    code: code ?? undefined,
                    is_automatic,
                  })
                ),
              },
              cart_id: prev.id,
              discount_tax_total: 0,
              discount_total: 0,
              id: generateOptimisticItemId(lineItem.productVariant.id),
              is_discountable: false,
              is_tax_inclusive: false,
              item_subtotal: priceAmount * lineItem.quantity,
              item_tax_total: 0,
              item_total: priceAmount * lineItem.quantity,
              original_subtotal: priceAmount * lineItem.quantity,
              original_tax_total: 0,
              original_total: priceAmount * lineItem.quantity,
              product: lineItem.productVariant.product || undefined,
              quantity: lineItem.quantity,
              requires_shipping: true,
              subtotal: priceAmount * lineItem.quantity,
              tax_total: 0,
              title: lineItem.productVariant.title || "",
              total: priceAmount * lineItem.quantity,
              thumbnail:
                lineItem.productVariant.product?.thumbnail || undefined,
              unit_price: priceAmount,
              variant: lineItem.productVariant || undefined,
              created_at: new Date(),
            }

            newItems.push(newItem)
          }

          const newTotal = calculateCartTotal(newItems)

          return {
            ...prev,
            item_subtotal: newTotal,
            items: newItems,
          }
        })

        await addToCartBulk({
          lineItems: payload.lineItems.map((lineItem) => ({
            variant_id: lineItem.productVariant.id,
            quantity: lineItem.quantity,
          })),
          countryCode,
        })
          .then(onCartUpdated)
          .catch((e) => {
            if (
              features.approvals &&
              e.message === "Cart is pending approval"
            ) {
              toast.error("Cart is locked for approval.")
            } else {
              toast.error("Failed to add to cart")
            }
          })
      })
    },
    [cart?.approvals, countryCode, setOptimisticCart, onCartUpdated]
  )

  useEffect(() => {
    addToCartEventBus.registerCartAddHandler(handleOptimisticAddToCart)
  }, [handleOptimisticAddToCart])

  const handleDeleteItem = async (lineItem: string) => {
    if (!optimisticCart?.items?.some(({ id }) => id === lineItem)) return

    const request = deleteLineItem(lineItem)
      .then(onCartUpdated)
      .catch(() => toast.error("Failed to delete item"))

    startTransition(async () => {
      setOptimisticCart((prev) => {
        if (!prev) return prev

        const items = prev.items?.filter(({ id }) => id !== lineItem) ?? []
        return { ...prev, item_subtotal: calculateCartTotal(items), items }
      })

      await request
    })
    await request
  }

  const handleUpdateCartQuantity = async (
    lineItem: string,
    quantity: number
  ) => {
    if (!optimisticCart?.items?.some(({ id }) => id === lineItem)) return

    const request = isOptimisticItemId(lineItem)
      ? undefined
      : updateLineItem({ lineId: lineItem, data: { quantity } })
          .then(onCartUpdated)
          .catch(() => toast.error("Failed to update cart quantity"))

    startTransition(async () => {
      setOptimisticCart((prev) => {
        if (!prev) return prev

        const items =
          prev.items?.map((item) => {
            if (item.id !== lineItem) return item

            const total = item.unit_price * quantity
            return { ...item, quantity, total, original_total: total }
          }) ?? []

        return { ...prev, item_subtotal: calculateCartTotal(items), items }
      })

      await request
    })
    await request
  }

  const handleEmptyCart = async () => {
    const request = emptyCart()
      .then(onCartUpdated)
      .catch(() => toast.error("Failed to empty cart"))
    startTransition(async () => {
      setOptimisticCart(null)
      await request
    })
    await request
  }

  const sortedItems = useMemo(() => {
    return optimisticCart?.items
      ?.slice()
      .sort(
        (a, b) =>
          (b.created_at ? new Date(b.created_at).getTime() : 0) -
          (a.created_at ? new Date(a.created_at).getTime() : 0)
      )
  }, [optimisticCart])

  return (
    <CartContext.Provider
      value={{
        cart: optimisticCart ? { ...optimisticCart, items: sortedItems } : null,
        handleDeleteItem,
        handleUpdateCartQuantity,
        handleEmptyCart,
        isUpdatingCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => {
  const context = useContext(CartContext)
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider")
  }
  return context
}

const OPTIMISTIC_ITEM_ID_PREFIX = "__optimistic__"

function generateOptimisticItemId(variantId: string) {
  return `${OPTIMISTIC_ITEM_ID_PREFIX}-${variantId}`
}

export function isOptimisticItemId(id: string) {
  return id.startsWith(OPTIMISTIC_ITEM_ID_PREFIX)
}

function calculateCartTotal(cartItems: StoreCartLineItem[]) {
  return (
    cartItems.reduce((acc, item) => acc + item.unit_price * item.quantity, 0) ||
    0
  )
}
