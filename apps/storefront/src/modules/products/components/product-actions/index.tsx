"use client"

import { captureEvent } from "@lib/analytics/posthog"
import { publishCart } from "@lib/cart-store"
import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import { initialVariant } from "@lib/retail-catalog"
import { convertToLocale } from "@lib/util/money"
import type {
  CartConflictReason,
  PurchaseMode as PurchaseModeValue,
  SubscriptionOffer,
} from "@lib/util/subscription-types"
import { cadenceKey } from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import QuantityStepper from "@modules/common/components/quantity-stepper"
import { clx } from "@modules/common/components/ui"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import PurchaseMode, {
  ONE_TIME_KEY,
  frequencyPrice,
} from "@modules/products/components/purchase-mode"
import CartConflict from "@modules/products/components/purchase-mode/cart-conflict"
import { useSelectedVariant } from "@modules/products/context/selected-variant"
import { isEqual } from "lodash"
import { useParams, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
  /** Subscribe & save offer for this product, fetched on the server. */
  offer?: SubscriptionOffer | null
  /** Variant-scoped offers across the product's variants, fetched on the server. */
  offers?: readonly SubscriptionOffer[]
}

type AddSource = "inline" | "mobile"
type AddFeedback =
  | { kind: "error"; source: AddSource }
  | { kind: "conflict"; source: AddSource; adding: PurchaseModeValue; reason: CartConflictReason }

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  disabled,
  offer = null,
  offers,
}: ProductActionsProps) {
  const searchParams = useSearchParams()
  const isRitualSet = product.handle === "ritual-preparation-set"
  const { setVariantId } = useSelectedVariant()

  const [options, setOptions] = useState<Record<string, string | undefined>>(
    () => {
      const initial = initialVariant(product, searchParams.get("v_id"))
      return initial ? optionsAsKeymap(initial.options) ?? {} : {}
    }
  )
  const [isAdding, setIsAdding] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [addStatus, setAddStatus] = useState("")
  const [feedback, setFeedback] = useState<AddFeedback | null>(null)
  const [purchaseKey, setPurchaseKey] = useState<string>(ONE_TIME_KEY)
  const countryCode = useParams().countryCode as string

  useEffect(() => {
    const initial = initialVariant(product, searchParams.get("v_id"))
    if (initial) {
      setOptions((prev) =>
        Object.keys(prev).length > 0
          ? prev
          : optionsAsKeymap(initial.options) ?? {}
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.variants])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    if (product.variants.length === 1) {
      return product.variants[0]
    }

    return product.variants.find((v) => isEqual(optionsAsKeymap(v.options), options))
  }, [product.variants, options])

  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  const candidateOffers = offers ?? (offer ? [offer] : [])
  const eligibleOffer =
    candidateOffers.find(
      (candidate) =>
        candidate.product_id === product.id &&
        candidate.variant_id === selectedVariant?.id
    ) ?? null
  const selectedFrequency =
    eligibleOffer?.allowed_frequencies.find((f) => cadenceKey(f) === purchaseKey) ??
    null
  const grossAmount = selectedVariant?.calculated_price?.calculated_amount ?? null
  const currencyCode = selectedVariant?.calculated_price?.currency_code ?? null
  const subscribing = selectedFrequency !== null

  useEffect(() => {
    setFeedback(null)
  }, [purchaseKey, selectedVariant?.id])

  useEffect(() => {
    setPurchaseKey(ONE_TIME_KEY)
  }, [selectedVariant?.id])

  useEffect(() => {
    const value = selectedVariant?.id ?? null
    setVariantId(value)

    const url = new URL(window.location.href)
    if (url.searchParams.get("v_id") === value) {
      return
    }

    if (value) {
      url.searchParams.set("v_id", value)
    } else {
      url.searchParams.delete("v_id")
    }

    window.history.replaceState(window.history.state, "", url)
  }, [selectedVariant, setVariantId])

  const inStock = useMemo(() => {
    if (selectedVariant && !selectedVariant.manage_inventory) {
      return true
    }

    if (selectedVariant?.allow_backorder) {
      return true
    }

    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant?.inventory_quantity || 0) > 0
    ) {
      return true
    }

    return false
  }, [selectedVariant])

  const stockLimit = selectedVariant?.manage_inventory && !selectedVariant.allow_backorder
    ? Math.max(1, selectedVariant.inventory_quantity ?? 0)
    : Number.MAX_SAFE_INTEGER
  const selectedQuantity = subscribing ? 1 : Math.min(quantity, stockLimit)
  const purchaseDisabled = !!disabled || !inStock || isAdding || !selectedVariant

  const actionsRef = useRef<HTMLDivElement>(null)
  const inView = useIntersection(actionsRef, "0px")

  const handleAddToCart = async (source: AddSource, replaceCart = false) => {
    if (purchaseDisabled || !selectedVariant?.id) return

    if (!replaceCart) setFeedback(null)
    setAddStatus("")
    setIsAdding(true)

    try {
      const result = await addToCart({
        variantId: selectedVariant.id,
        quantity: selectedQuantity,
        countryCode,
        replaceCart,
        subscription: selectedFrequency
          ? {
              frequency_interval: selectedFrequency.frequency_interval,
              frequency_value: selectedFrequency.frequency_value,
            }
          : undefined,
      })

      if (result.status === "conflict") {
        setFeedback({
          kind: "conflict",
          source,
          adding: result.adding,
          reason: result.reason,
        })
        return
      }

      setFeedback(null)
      publishCart(result.cart)
      captureEvent("add_to_cart", {
        product_handle: product.handle,
        variant_id: selectedVariant.id,
        quantity: selectedQuantity,
        is_subscription: subscribing,
      })
      const itemName = [product.title, selectedVariant.title].filter(Boolean).join(", ")
      const amount = selectedQuantity > 1 ? `${selectedQuantity} × ` : ""
      setAddStatus(`${amount}${itemName} added to cart.`)
    } catch {
      setFeedback({ kind: "error", source })
      return
    } finally {
      setIsAdding(false)
    }
  }

  const mobileFeedback = feedback?.source === "mobile" && !inView
  const feedbackContent =
    feedback?.kind === "error" ? (
      <p role="alert" className="text-sm text-ember">
        Couldn’t add this item. Please try again.
      </p>
    ) : feedback?.kind === "conflict" ? (
      <CartConflict
        adding={feedback.adding}
        reason={feedback.reason}
        busy={isAdding}
        onReplace={() => handleAddToCart(feedback.source, true)}
        onKeep={() => setFeedback(null)}
      />
    ) : null

  const subscriptionPrice = selectedFrequency
    ? frequencyPrice(grossAmount, selectedFrequency)
    : null
  const mobileSubscription =
    selectedFrequency && subscriptionPrice !== null && currencyCode
      ? {
          price: convertToLocale({
            amount: subscriptionPrice,
            currency_code: currencyCode,
          }),
          originalPrice:
            grossAmount !== null && grossAmount !== subscriptionPrice
              ? convertToLocale({
                  amount: grossAmount,
                  currency_code: currencyCode,
                })
              : null,
        }
      : null

  return (
    <div
      className={clx("flex flex-col", isRitualSet ? "gap-y-4 small:gap-y-6" : "gap-y-4 small:gap-y-5")}
      ref={isRitualSet ? undefined : actionsRef}
    >
      <div role="status" className="sr-only">{addStatus}</div>
      <ProductPrice product={product} variant={selectedVariant} />

      {(product.variants?.length ?? 0) > 1 && (
        <div className="flex flex-col gap-y-4">
          {(product.options || []).map((option) => (
            <div key={option.id}>
              <OptionSelect
                option={option}
                current={options[option.id]}
                updateOption={setOptionValue}
                title={option.title ?? ""}
                data-testid="product-options"
                disabled={!!disabled || isAdding}
              />
            </div>
          ))}
        </div>
      )}

      {!!eligibleOffer?.allowed_frequencies.length && (
        <PurchaseMode
          offer={eligibleOffer}
          grossAmount={grossAmount}
          currencyCode={currencyCode}
          selected={purchaseKey}
          onSelect={setPurchaseKey}
          disabled={!!disabled || isAdding}
        />
      )}

      <div
        ref={isRitualSet ? actionsRef : undefined}
        className="flex flex-col gap-y-2.5"
      >
        <div className="flex items-stretch gap-3">
          {!subscribing && (
            <QuantityStepper
              value={selectedQuantity}
              onChange={setQuantity}
              max={stockLimit}
              disabled={purchaseDisabled}
              className={clx(
                "shrink-0 bg-paper-light",
                isRitualSet ? "border-mist-strong" : "border-mist-strong"
              )}
            />
          )}
          <button
            type="button"
            onClick={() => handleAddToCart("inline")}
            disabled={purchaseDisabled}
            className={clx(
              "btn-ink flex-1",
              isRitualSet && "min-h-12 small:min-h-[52px]"
            )}
            data-testid="add-product-button"
          >
            {isAdding
              ? "Adding…"
              : !selectedVariant
              ? "Select an option"
              : !inStock
              ? "Out of stock"
              : subscribing
              ? subscriptionPrice !== null && currencyCode
                ? `Subscribe — ${convertToLocale({ amount: subscriptionPrice, currency_code: currencyCode })}`
                : "Subscribe"
              : grossAmount !== null && currencyCode
              ? `Add to cart — ${convertToLocale({ amount: grossAmount * selectedQuantity, currency_code: currencyCode })}`
              : "Add to cart"}
          </button>
        </div>
        {subscribing && (
          <p
            className="text-xs text-ink-muted"
            data-testid="subscription-reassurance"
          >
            Plus shipping and tax. Skip, pause or cancel any time from your
            account.
          </p>
        )}
      </div>

      {!mobileFeedback && feedbackContent}

      <MobileActions
        product={product}
        variant={selectedVariant}
        options={options}
        updateOptions={setOptionValue}
        inStock={inStock}
        handleAddToCart={() => handleAddToCart("mobile")}
        feedback={mobileFeedback ? feedbackContent : null}
        isAdding={isAdding}
        quantity={selectedQuantity}
        subscription={mobileSubscription}
        show={!inView && (!isRitualSet || !disabled)}
        optionsDisabled={!!disabled || isAdding}
      />
    </div>
  )
}
