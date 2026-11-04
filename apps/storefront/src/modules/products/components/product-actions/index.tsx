"use client"

import { publishCart } from "@lib/cart-store"
import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import { HttpTypes } from "@medusajs/types"
import { track } from "@lib/klaviyo"
import { servingsFor, variantGrams } from "@lib/util/grade"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { isEqual } from "lodash"
import { useSelectedVariant } from "@modules/products/context/selected-variant"
import { useParams, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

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
}: ProductActionsProps) {
  const searchParams = useSearchParams()
  const { setVariantId } = useSelectedVariant()

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)
  const countryCode = useParams().countryCode as string

  // Preselect the variant from ?v_id=, otherwise the first one (the tin),
  // so the price, servings and add-to-cart button are live on first view.
  useEffect(() => {
    const fromUrl = product.variants?.find(
      (v) => v.id === searchParams.get("v_id")
    )
    const initial = fromUrl ?? product.variants?.[0]
    if (initial) {
      setOptions(optionsAsKeymap(initial.options) ?? {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.variants])

  // Caption each option value with servings and the per-gram saving, which
  // is what makes the 100g pouch the obvious refill.
  const captions = useMemo(() => {
    const perGram = (v: HttpTypes.StoreProductVariant) => {
      const grams = variantGrams(v)
      const amount = v.calculated_price?.calculated_amount
      return grams && amount ? amount / grams : null
    }
    const rates = (product.variants ?? [])
      .map(perGram)
      .filter((r): r is number => r !== null)
    const highest = rates.length ? Math.max(...rates) : null

    const result: Record<string, string | undefined> = {}
    for (const variant of product.variants ?? []) {
      const value = variant.options?.[0]?.value
      const servings = servingsFor(variant)
      const rate = perGram(variant)
      if (!value || !servings) {
        continue
      }
      const saving =
        rate && highest && rate < highest
          ? Math.round((1 - rate / highest) * 100)
          : 0
      result[value] = `~${servings} bowls${saving ? ` · save ${saving}% per gram` : ""}`
    }
    return result
  }, [product.variants])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // Publish the selection to the gallery (client side, no server round trip)
  // and mirror it into ?v_id= so a variant link can be shared. The URL is
  // written with history.replaceState, which Next.js syncs into
  // useSearchParams, instead of router.replace(): that would start an RSC
  // navigation of the whole product page on every format change just to swap
  // gallery images, and runs alongside the add-to-cart server action.
  useEffect(() => {
    const value = isValidVariant ? selectedVariant?.id ?? null : null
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariant, isValidVariant])

  // check if the selected variant is in stock
  const inStock = useMemo(() => {
    // If we don't manage inventory, we can always add to cart
    if (selectedVariant && !selectedVariant.manage_inventory) {
      return true
    }

    // If we allow back orders on the variant, we can add to cart
    if (selectedVariant?.allow_backorder) {
      return true
    }

    // If there is inventory available, we can add to cart
    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant?.inventory_quantity || 0) > 0
    ) {
      return true
    }

    // Otherwise, we can't add to cart
    return false
  }, [selectedVariant])

  const actionsRef = useRef<HTMLDivElement>(null)

  const inView = useIntersection(actionsRef, "0px")

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return null

    setIsAdding(true)

    try {
      const cart = await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
      publishCart(cart)
    } catch (error) {
      setIsAdding(false)
      throw error
    }

    track("Added to Cart", {
      ProductName: product.title,
      ProductID: product.id,
      VariantName: selectedVariant.title,
      SKU: selectedVariant.sku,
      Price: selectedVariant.calculated_price?.calculated_amount,
      Currency: selectedVariant.calculated_price?.currency_code,
      ImageURL: product.thumbnail,
    })

    setIsAdding(false)
  }

  return (
    <>
      <div className="flex flex-col gap-y-5" ref={actionsRef}>
        <div>
          {(product.variants?.length ?? 0) > 1 && (
            <div className="flex flex-col gap-y-4">
              {(product.options || []).map((option) => {
                return (
                  <div key={option.id}>
                    <OptionSelect
                      option={option}
                      current={options[option.id]}
                      updateOption={setOptionValue}
                      title={option.title ?? ""}
                      captions={captions}
                      data-testid="product-options"
                      disabled={!!disabled || isAdding}
                    />
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <ProductPrice product={product} variant={selectedVariant} />

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={
            !inStock ||
            !selectedVariant ||
            !!disabled ||
            isAdding ||
            !isValidVariant
          }
          className="btn-ink w-full"
          data-testid="add-product-button"
        >
          {isAdding
            ? "Adding…"
            : !selectedVariant
            ? "Select an option"
            : !inStock || !isValidVariant
            ? "Out of stock"
            : "Add to cart"}
        </button>
        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show={!inView}
          optionsDisabled={!!disabled || isAdding}
        />
      </div>
    </>
  )
}
