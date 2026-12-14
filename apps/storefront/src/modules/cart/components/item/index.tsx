"use client"

import { publishCart } from "@lib/cart-store"
import { updateLineItem } from "@lib/data/cart"
import {
  cadenceKey,
  canChangeQuantity,
  formatCadence,
  getItemCadence,
} from "@lib/util/subscriptions"
import type { SubscriptionFrequency } from "@lib/util/subscription-types"
import { HttpTypes } from "@medusajs/types"
import { useCartStatus } from "@modules/cart/components/cart-status"
import SubscriptionLineLabel from "@modules/cart/components/subscription-line-label"
import { getCartItemName } from "@modules/cart/util/item-name"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuantityBadge from "@modules/common/components/quantity-badge"
import QuantityStepper from "@modules/common/components/quantity-stepper"
import { Text } from "@modules/common/components/ui"
import ChevronDown from "@modules/common/icons/chevron-down"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
  subscriptionFrequencies?: SubscriptionFrequency[]
}

const Item = ({
  item,
  type = "full",
  currencyCode,
  subscriptionFrequencies,
}: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const announce = useCartStatus()
  const itemName = getCartItemName(item)
  const itemTitle = item.product_title || item.title

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    try {
      const updated = await updateLineItem({
        lineId: item.id,
        quantity,
      })
      if (updated) {
        publishCart(updated)
      }
      announce(`Quantity for ${itemName} updated to ${quantity}.`)
    } catch {
      setError("Couldn’t change the quantity. Please try again.")
    } finally {
      setUpdating(false)
    }
  }

  const changeCadence = async (selectedKey: string) => {
    const match = subscriptionFrequencies?.find(
      (freq) => cadenceKey(freq) === selectedKey
    )
    if (!match) {
      return
    }

    setError(null)
    setUpdating(true)

    try {
      const updated = await updateLineItem({
        lineId: item.id,
        quantity: 1,
        metadata: {
          ...(item.metadata ?? {}),
          is_subscription: true,
          frequency_interval: match.frequency_interval,
          frequency_value: match.frequency_value,
        },
      })
      if (updated) {
        publishCart(updated)
      }
      announce(
        `Delivery cadence for ${itemName} updated to ${match.label || formatCadence(match)}.`
      )
    } catch {
      setError("Couldn’t change the delivery cadence. Please try again.")
    } finally {
      setUpdating(false)
    }
  }

  // TODO: Update this to grab the actual max inventory
  const maxQtyFromInventory = 10
  const maxQuantity = item.variant?.manage_inventory ? 10 : maxQtyFromInventory
  // A subscription is one item per delivery, so its quantity is fixed.
  const quantityEditable = canChangeQuantity(item)
  const currentCadence = getItemCadence(item)
  const showCadenceSelector =
    type === "full" &&
    !quantityEditable &&
    Boolean(currentCadence) &&
    Boolean(subscriptionFrequencies && subscriptionFrequencies.length > 1)

  const variantFormat =
    typeof item.variant?.metadata?.format === "string"
      ? item.variant.metadata.format
      : null

  if (type === "preview") {
    return (
      <div
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 border-b border-mist py-4"
        data-testid="product-row"
      >
        <div className="relative flex w-16 shrink-0">
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            size="square"
            alt=""
            cutoutInset="tight"
            variantFormat={variantFormat}
          />
          <QuantityBadge quantity={item.quantity} showSingle />
        </div>
        <div className="flex min-w-0 flex-col max-small:[overflow-wrap:anywhere]">
          <Text
            className="font-serif text-base text-ink leading-snug"
            data-testid="product-title"
          >
            {itemTitle}
          </Text>
          <LineItemOptions
            variant={item.variant}
            data-testid="product-variant"
          />
          <SubscriptionLineLabel item={item} />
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

  return (
    <div
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 border-b border-mist py-4 transition-colors hover:bg-paper-deep/35"
      data-testid="product-row"
    >
      <div className="w-16 xsmall:w-20 small:w-24">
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
            variantFormat={variantFormat}
          />
        </LocalizedClientLink>
      </div>
      <div className="flex min-w-0 flex-col max-small:[overflow-wrap:anywhere]">
        <Text
          className="font-serif text-base small:text-lg text-ink leading-snug"
          data-testid="product-title"
        >
          {itemTitle}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
        <SubscriptionLineLabel item={item} showCadence={!showCadenceSelector} />
        {(quantityEditable || showCadenceSelector) && (
          <div className="mt-2.5 flex items-center gap-2">
            {quantityEditable ? (
              <QuantityStepper
                value={item.quantity}
                onChange={changeQuantity}
                max={maxQuantity}
                disabled={updating}
                decreaseLabel={`Decrease quantity for ${itemName}`}
                increaseLabel={`Increase quantity for ${itemName}`}
                outputLabel={`Quantity for ${itemName}`}
                size="default"
              />
            ) : currentCadence && subscriptionFrequencies ? (
              <div className="relative inline-flex items-center">
                <select
                  aria-label={`Delivery cadence for ${itemName}`}
                  value={cadenceKey(currentCadence)}
                  disabled={updating}
                  onChange={(event) => changeCadence(event.target.value)}
                  data-testid="subscription-cadence-select"
                  className="h-control appearance-none border border-mist bg-paper pl-3 pr-8 text-sm text-ink transition-colors hover:border-ink/60 focus:border-ink focus:outline-none disabled:opacity-50 cursor-pointer"
                >
                  {subscriptionFrequencies.map((freq) => {
                    const key = cadenceKey(freq)
                    return (
                      <option key={key} value={key}>
                        {freq.label || formatCadence(freq)}
                      </option>
                    )
                  })}
                </select>
                <ChevronDown
                  size="14"
                  className="pointer-events-none absolute right-2.5 text-ink-muted"
                  aria-hidden="true"
                />
              </div>
            ) : null}
            {updating && <Spinner />}
          </div>
        )}
        <ErrorMessage error={error} data-testid="product-error-message" />
      </div>
      <div className="flex flex-col items-end justify-between text-sm tabular-nums max-xsmall:[overflow-wrap:anywhere]">
        <LineItemPrice
          item={item}
          style="tight"
          currencyCode={currencyCode}
        />
        <DeleteButton
          id={item.id}
          itemName={itemName}
          showIcon={false}
          className="mt-2"
          onError={setError}
          data-testid="product-delete-button"
        >
          Remove
        </DeleteButton>
      </div>
    </div>
  )
}

export default Item
