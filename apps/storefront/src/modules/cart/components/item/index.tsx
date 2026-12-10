"use client"

import { Table, Text, clx } from "@modules/common/components/ui"
import { updateLineItem } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { canChangeQuantity } from "@lib/util/subscriptions"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import { useCartStatus } from "@modules/cart/components/cart-status"
import SubscriptionLineLabel from "@modules/cart/components/subscription-line-label"
import { getCartItemName } from "@modules/cart/util/item-name"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuantityBadge from "@modules/common/components/quantity-badge"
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

  const thumbnailLink = (
    <LocalizedClientLink
      href={`/products/${item.product_handle}`}
      aria-label={itemTitle}
      className={clx("relative flex", {
        "w-16": type === "preview",
        "w-10 xsmall:w-14 small:w-24": type === "full",
      })}
    >
      <Thumbnail
        thumbnail={item.thumbnail}
        images={item.variant?.product?.images}
        size="square"
        alt=""
      />
      <QuantityBadge quantity={item.quantity} />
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

  if (type === "full") {
    return (
      <div
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 border-b border-mist py-4 transition-colors hover:bg-paper-deep/35"
        data-testid="product-row"
      >
        <div className="w-14 small:w-24 max-xsmall:w-12">{thumbnailLink}</div>
        <div className="flex min-w-0 flex-col max-small:[overflow-wrap:anywhere]">
          {itemDetails}
          <div className="mt-2 flex gap-2 items-center small:gap-[3px] max-xsmall:flex-col max-xsmall:items-start max-xsmall:gap-1">
            <DeleteButton
              id={item.id}
              itemName={itemName}
              compact
              onError={setError}
              data-testid="product-delete-button"
            />
            {quantityEditable ? (
              <CartItemSelect
                value={item.quantity}
                onChange={(value) =>
                  changeQuantity(parseInt(value.target.value))
                }
                aria-label={`Quantity for ${itemName}`}
                disabled={updating}
                className="w-16"
                data-testid="product-select-button"
              >
                {/* TODO: Update this with the v2 way of managing inventory */}
                {Array.from(
                  {
                    length: Math.min(maxQuantity, 10),
                  },
                  (_, i) => (
                    <option value={i + 1} key={i}>
                      {i + 1}
                    </option>
                  )
                )}
              </CartItemSelect>
            ) : (
              <span
                className="inline-flex min-h-control w-16 items-center justify-center bg-paper-deep text-storefront-small text-ink-muted tabular-nums"
                data-testid="subscription-fixed-quantity"
              >
                1
              </span>
            )}
            {updating && <Spinner />}
          </div>
          <ErrorMessage error={error} data-testid="product-error-message" />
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
    <Table.Row
      className="w-full border-b border-mist hover:bg-paper-deep/35 transition-colors"
      data-testid="product-row"
    >
      <Table.Cell className="!pl-0 w-14 small:w-24 py-4">
        {thumbnailLink}
      </Table.Cell>

      <Table.Cell className="text-left py-4">{itemDetails}</Table.Cell>

      <Table.Cell className="!pr-0 py-4 text-sm tabular-nums">
        <span className="!pr-0 flex flex-col items-end h-full justify-center">
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
