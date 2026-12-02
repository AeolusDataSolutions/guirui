import { Dialog, Transition } from "@headlessui/react"
import { clx } from "@modules/common/components/ui"
import React, { Fragment, useMemo } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import ChevronDown from "@modules/common/icons/chevron-down"
import X from "@modules/common/icons/x"

import { getProductPrice } from "@lib/util/get-product-price"
import { isSimpleProduct } from "@lib/util/product"
import { HttpTypes } from "@medusajs/types"
import OptionSelect from "./option-select"

type MobileActionsProps = {
  product: HttpTypes.StoreProduct
  variant?: HttpTypes.StoreProductVariant
  options: Record<string, string | undefined>
  updateOptions: (title: string, value: string) => void
  inStock?: boolean
  handleAddToCart: () => void
  feedback?: React.ReactNode
  isAdding?: boolean
  quantity: number
  show: boolean
  optionsDisabled: boolean
  /** Set when "Subscribe & save" is chosen: the discounted price to show. */
  subscription?: { price: string; originalPrice: string | null } | null
}

const MobileActions: React.FC<MobileActionsProps> = ({
  product,
  variant,
  options,
  updateOptions,
  inStock,
  handleAddToCart,
  feedback,
  isAdding,
  quantity,
  show,
  optionsDisabled,
  subscription = null,
}) => {
  const { state, open, close } = useToggleState()

  const price = getProductPrice({
    product,
    variantId: variant?.id,
  })

  const selectedPrice = useMemo(() => {
    if (!price) {
      return null
    }
    const { variantPrice, cheapestPrice } = price

    return variantPrice || cheapestPrice || null
  }, [price])

  const isSimple = isSimpleProduct(product)
  const isRitualSet = product.handle === "ritual-preparation-set"

  return (
    <>
      <div
        className={clx("small:hidden inset-x-0 bottom-0 fixed z-40", {
          "pointer-events-none": !show,
        })}
      >
        <Transition
          as={Fragment}
          show={show}
          enter="ease-out duration-200"
          enterFrom="opacity-0 translate-y-2"
          enterTo="opacity-100 translate-y-0"
          leave="ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-2"
        >
          <div
            className="bg-paper-light/95 backdrop-blur-md border-t border-mist-strong px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] w-full"
            data-testid="mobile-actions"
          >
            <div className={clx("flex items-center justify-between", isRitualSet ? "gap-5" : "gap-3")}>
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span
                    className={isRitualSet ? "sr-only" : "truncate font-serif text-sm text-ink"}
                    data-testid="mobile-title"
                  >
                    {product.title}
                  </span>
                  {subscription ? (
                    <span className="text-storefront-small text-ink tabular-nums shrink-0">
                      {subscription.price}
                    </span>
                  ) : selectedPrice ? (
                    <span
                      className={clx(
                        "shrink-0 tabular-nums",
                        isRitualSet ? "text-sm font-medium" : "text-xs",
                        selectedPrice.price_type === "sale"
                          ? "text-matcha-dark"
                          : "text-ink"
                      )}
                    >
                      {selectedPrice.calculated_price}
                    </span>
                  ) : null}
                </div>

                {!isSimple && (
                  <button
                    type="button"
                    onClick={open}
                    className="inline-flex items-center gap-1 self-start text-xs text-ink-muted underline underline-offset-4 hover:text-matcha"
                    data-testid="mobile-actions-button"
                  >
                    <span className="truncate max-w-[180px]">
                      {variant
                        ? Object.values(options).filter(Boolean).join(" / ")
                        : "Select format"}
                    </span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock || !variant || optionsDisabled}
                className={clx("btn-ink shrink-0 px-3", isRitualSet && "flex-1")}
                data-testid="mobile-cart-button"
              >
                {isAdding
                  ? "Adding…"
                  : !variant
                  ? "Select"
                  : !inStock
                  ? "Out of stock"
                  : subscription
                  ? "Subscribe"
                  : quantity > 1
                  ? `Add ${quantity} to cart`
                  : "Add to cart"}
              </button>
            </div>
            {feedback && <div className="pt-2">{feedback}</div>}
          </div>
        </Transition>
      </div>

      <Transition appear show={state} as={Fragment}>
        <Dialog as="div" className="relative z-[75]" onClose={close}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm" />
          </Transition.Child>

          <div className="fixed bottom-0 inset-x-0">
            <div className="flex min-h-full items-end justify-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200"
                enterFrom="opacity-0 translate-y-4"
                enterTo="opacity-100 translate-y-0"
                leave="ease-in duration-150"
                leaveFrom="opacity-100 translate-y-0"
                leaveTo="opacity-0 translate-y-4"
              >
                <Dialog.Panel
                  className="w-full bg-paper border-t border-mist-strong text-left flex flex-col gap-y-4 px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
                  data-testid="mobile-actions-modal"
                >
                  <div className="flex items-center justify-between">
                    <Dialog.Title className="font-serif text-lg text-ink">
                      {product.title}
                    </Dialog.Title>
                    <button
                      type="button"
                      onClick={close}
                      aria-label="Close options"
                      className="w-9 h-9 border border-mist-strong bg-paper-light text-ink flex justify-center items-center hover:border-ink transition-colors"
                      data-testid="close-modal-button"
                    >
                      <X />
                    </button>
                  </div>

                  {(product.variants?.length ?? 0) > 1 && (
                    <div className="flex flex-col gap-y-5">
                      {(product.options || []).map((option) => (
                        <div key={option.id}>
                          <OptionSelect
                            option={option}
                            current={options[option.id]}
                            updateOption={(id, val) => {
                              updateOptions(id, val)
                              close()
                            }}
                            title={option.title ?? ""}
                            disabled={optionsDisabled}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  )
}

export default MobileActions
