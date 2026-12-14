"use client"

import type { CompanyAccess } from "@/lib/util/company-status"
import { useCart } from "@/lib/context/cart-context"
import { maxQuantity as quantityLimit } from "@/lib/util/samples"
import AddNoteButton from "@/modules/cart/components/add-note-button"
import DeleteButton from "@/modules/common/components/delete-button"
import LineItemPrice from "@/modules/common/components/line-item-price"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import QuantityStepper from "@/modules/common/components/quantity-stepper"
import Spinner from "@/modules/common/icons/spinner"
import Thumbnail from "@/modules/products/components/thumbnail"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { startTransition, useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  showBorders?: boolean
  currencyCode: string
  access: CompanyAccess
  disabled?: boolean
}

const ItemFull = ({
  item,
  showBorders = true,
  currencyCode,
  access,
  disabled,
}: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [quantity, setQuantity] = useState(item.quantity.toString())

  const { handleDeleteItem, handleUpdateCartQuantity } = useCart()

  const changeQuantity = async (newQuantity: number) => {
    setError(null)
    // setUpdating(true)

    startTransition(() => {
      setQuantity(newQuantity.toString())
    })

    await handleUpdateCartQuantity(item.id, Number(newQuantity))
  }

  const [previousQuantity, setPreviousQuantity] = useState(item.quantity)
  if (previousQuantity !== item.quantity) {
    setPreviousQuantity(item.quantity)
    setQuantity(item.quantity.toString())
  }

  const handleBlur = (value: number) => {
    if (value === item.quantity) {
      return
    }

    if (value > maxQuantity) {
      changeQuantity(maxQuantity)
    }

    if (value < 1) {
      setUpdating(true)
      handleDeleteItem(item.id)
      setUpdating(false)
    }

    changeQuantity(value)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) {
      return
    }

    if (e.key === "Enter") {
      changeQuantity(Number(quantity))
    }

    if (e.key === "ArrowUp" && e.shiftKey) {
      e.preventDefault()
      setQuantity((Number(quantity) + 10).toString())
    }

    if (e.key === "ArrowDown" && e.shiftKey) {
      e.preventDefault()
      setQuantity((Number(quantity) - 10).toString())
    }
  }

  const maxQuantity = quantityLimit(
    item.unit_price,
    item.variant?.inventory_quantity ?? 100
  )

  return (
    <div
      className={clx(
        "flex w-full items-start justify-between gap-4 py-6",
        showBorders && "border-b border-mist"
      )}
    >
      <div className="flex gap-x-4 items-start">
        <LocalizedClientLink href={`/products/${item.product_handle}`}>
          <Thumbnail
            thumbnail={item.thumbnail}
            size="square"
            type="full"
            className="w-20 h-20"
          />
        </LocalizedClientLink>
        <div className="flex flex-col gap-y-2 justify-between min-h-full self-stretch">
          <div className="flex flex-col">
            <span className="font-serif text-base small:text-lg leading-snug text-ink">
              {item.product?.title}
            </span>
            <span className="text-storefront-small text-ink-muted">
              {item.variant?.title}
            </span>
          </div>
          <div className="flex flex-col gap-3 small:flex-row small:flex-wrap small:items-center">
            <LineItemPrice
              className="flex small:hidden self-start"
              item={item}
              currencyCode={currencyCode}
              access={access}
            />
            <div className="flex items-center gap-x-3">
              {updating ? (
                <div className="inline-flex h-control w-28 items-center justify-center border border-mist">
                  <Spinner size="12" />
                </div>
              ) : (
                <QuantityStepper
                  value={quantity}
                  numericValue={item.quantity}
                  min={1}
                  max={maxQuantity}
                  disabled={disabled}
                  decreaseLabel={`Decrease quantity of ${item.product?.title ?? "item"}`}
                  increaseLabel={`Increase quantity of ${item.product?.title ?? "item"}`}
                  inputLabel={`Quantity of ${item.product?.title ?? "item"}`}
                  onDecrement={() => changeQuantity(item.quantity - 1)}
                  onIncrement={() => changeQuantity(item.quantity + 1)}
                  onInputChange={(val) => setQuantity(val)}
                  onInputBlur={(val) => handleBlur(val)}
                  onInputKeyDown={handleKeyDown}
                />
              )}

              <DeleteButton id={item.id} disabled={disabled} />
            </div>
            <AddNoteButton
              item={item as HttpTypes.StoreCartLineItem}
              disabled={disabled}
            />
          </div>
        </div>
      </div>
      <div className="flex flex-col items-start justify-between min-h-full self-stretch">
        <LineItemPrice
          className="hidden small:flex"
          item={item}
          currencyCode={currencyCode}
          access={access}
        />
      </div>
    </div>
  )
}

export default ItemFull
