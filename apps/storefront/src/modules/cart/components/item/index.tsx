"use client"

import { Text, clx } from "@modules/common/components/ui"
import { updateLineItem } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { canChangeQuantity } from "@lib/util/subscriptions"
import { useCartStatus } from "@modules/cart/components/cart-status"
import SubscriptionLineLabel from "@modules/cart/components/subscription-line-label"
import { getCartItemName } from "@modules/cart/util/item-name"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuantityStepper from "@modules/common/components/quantity-stepper"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
}

const Item = ({ item, type = "full", currencyCode }: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const announce = useCartStatus()
  const itemName = getCartItemName(item)
  const itemTitle = item.product_title || item.title

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    try {
      await updateLineItem({
        lineId: item.id,
        quantity,
      })
      announce(`Quantity for ${itemName} updated to ${quantity}.`)
    } catch {
      setError("Couldn’t change the quantity. Please try again.")
    } finally {
      setUpdating(false)
    }
  }

  // TODO: Update this to grab the actual max inventory
  const maxQtyFromInventory = 10
  const maxQuantity = item.variant?.manage_inventory ? 10 : maxQtyFromInventory
  // A subscription is one item per delivery, so its quantity is fixed.
  const quantityEditable = canChangeQuantity(item)

  // Quantity is edited in place on every cart surface now, so no surface
  // here carries a badge; the stepper (full) / read-only preview total is
  // the only place the number lives. The badge remains on order items.
  const thumbnailLink = (
    <LocalizedClientLink
      href={`/products/${item.product_handle}`}
      aria-label={itemTitle}
      className="flex w-16 xsmall:w-20 small:w-24"
    >
      <Thumbnail
        thumbnail={item.thumbnail}
        images={item.variant?.product?.images}
        size="square"
        alt=""
        cutoutInset="tight"
        variantFormat={
          typeof item.variant?.metadata?.format === "string"
            ? item.variant.metadata.format
            : null
        }
      />
    </LocalizedClientLink>
  )

  const itemDetails = (
    <>
      <Text
        className="font-serif text-base small:text-lg text-ink leading-snug"
        data-testid="product-title"
      >
        {itemTitle}
      </Text>
      <LineItemOptions variant={item.variant} data-testid="product-variant" />
      <SubscriptionLineLabel item={item} />
    </>
  )

  const compact = type === "preview"
  const itemControls = (
    <>
      <div
        className={clx(
          "mt-2 flex items-center",
          quantityEditable ? "gap-3" : "gap-2.5 text-xs text-ink-muted"
        )}
      >
        {quantityEditable ? (
          <>
            <QuantityStepper
              value={item.quantity}
              onChange={changeQuantity}
              max={maxQuantity}
              disabled={updating}
              decreaseLabel={`Decrease quantity for ${itemName}`}
              increaseLabel={`Increase quantity for ${itemName}`}
              outputLabel={`Quantity for ${itemName}`}
              size={compact ? "compact" : "default"}
            />
            <DeleteButton
              id={item.id}
              itemName={itemName}
              compact
              className="shrink-0"
              onError={setError}
              data-testid="product-delete-button"
            />
          </>
        ) : (
          <>
            <span
              className="tabular-nums"
              data-testid="subscription-fixed-quantity"
            >
              Qty 1
            </span>
            <span aria-hidden="true">·</span>
            <DeleteButton
              id={item.id}
              itemName={itemName}
              compact
              className="shrink-0"
              onError={setError}
              data-testid="product-delete-button"
            >
              Remove
            </DeleteButton>
          </>
        )}
        {updating && <Spinner />}
      </div>
      <ErrorMessage error={error} data-testid="product-error-message" />
    </>
  )

  if (type === "full") {
    return (
      <div
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 border-b border-mist py-4 transition-colors hover:bg-paper-deep/35"
        data-testid="product-row"
      >
        <div className="w-16 xsmall:w-20 small:w-24">{thumbnailLink}</div>
        <div className="flex min-w-0 flex-col max-small:[overflow-wrap:anywhere]">
          {itemDetails}
          {itemControls}
        </div>
        <div className="text-sm tabular-nums max-xsmall:[overflow-wrap:anywhere]">
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 border-b border-mist py-4"
      data-testid="product-row"
    >
      <div className="w-16 xsmall:w-20 small:w-24">{thumbnailLink}</div>
      <div className="flex min-w-0 flex-col max-small:[overflow-wrap:anywhere]">
        {itemDetails}
        {itemControls}
      </div>
      <div className="text-sm tabular-nums whitespace-nowrap shrink-0">
        <LineItemPrice
          item={item}
          style="tight"
          currencyCode={currencyCode}
        />
      </div>
    </div>
  )
}

export default Item
