"use client"

import { Table, Text, clx } from "@modules/common/components/ui"
import { updateLineItem } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { canChangeQuantity } from "@lib/util/subscriptions"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import SubscriptionLineLabel from "@modules/cart/components/subscription-line-label"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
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

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    await updateLineItem({
      lineId: item.id,
      quantity,
    })
      .catch((err) => {
        setError(err.message)
      })
      .finally(() => {
        setUpdating(false)
      })
  }

  // TODO: Update this to grab the actual max inventory
  const maxQtyFromInventory = 10
  const maxQuantity = item.variant?.manage_inventory ? 10 : maxQtyFromInventory
  // A subscription is one item per delivery, so its quantity is fixed.
  const quantityEditable = canChangeQuantity(item)

  return (
    <Table.Row
      className="w-full border-b border-mist hover:bg-paper-deep/35 transition-colors"
      data-testid="product-row"
    >
      <Table.Cell className="!pl-0 w-14 small:w-24 py-4">
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          className={clx("flex border border-mist bg-paper-light", {
            "w-16": type === "preview",
            "small:w-24 w-14": type === "full",
          })}
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            size="square"
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell className="text-left py-4">
        <Text
          className="font-serif text-base small:text-lg text-ink leading-snug"
          data-testid="product-title"
        >
          {item.product_title}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
        <SubscriptionLineLabel item={item} />
      </Table.Cell>

      {type === "full" && (
        <Table.Cell className="py-4">
          <div className="flex gap-2 items-center small:w-28">
            <DeleteButton id={item.id} data-testid="product-delete-button" />
            {quantityEditable ? (
              <CartItemSelect
                value={item.quantity}
                onChange={(value) =>
                  changeQuantity(parseInt(value.target.value))
                }
                className="w-16 h-10"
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

                <option value={1} key={1}>
                  1
                </option>
              </CartItemSelect>
            ) : (
              <span
                className="w-16 h-10 inline-flex items-center justify-center border border-mist bg-paper-deep/50 font-mono text-xs text-ink-soft tabular-nums"
                data-testid="subscription-fixed-quantity"
              >
                1
              </span>
            )}
            {updating && <Spinner />}
          </div>
          <ErrorMessage error={error} data-testid="product-error-message" />
        </Table.Cell>
      )}

      {type === "full" && (
        <Table.Cell className="hidden small:table-cell py-4 font-mono text-sm tabular-nums">
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </Table.Cell>
      )}

      <Table.Cell className="!pr-0 py-4 font-mono text-sm tabular-nums">
        <span
          className={clx("!pr-0", {
            "flex flex-col items-end h-full justify-center": type === "preview",
          })}
        >
          {type === "preview" && item.quantity > 1 && (
            <span className="flex gap-x-1 font-mono text-xs text-ink-muted">
              <Text className="text-ink-muted">{item.quantity}x </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
          )}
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
