"use client"
import { checkoutErrorMessage } from "@lib/util/stale-server-action"
import { Radio, RadioGroup } from "@headlessui/react"
import { setShippingMethod } from "@lib/data/cart"
import { calculatePriceForShippingOption } from "@lib/data/fulfillment"
import { convertToLocale } from "@lib/util/money"
import { Loader } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import {
  EditorialButton,
  EditorialDivider,
  EditorialRadioDot,
  EditorialStepHeader,
} from "@modules/checkout/components/editorial-controls"
import ErrorMessage from "@modules/checkout/components/error-message"
import ShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"
import { clx } from "@modules/common/components/ui"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

const PICKUP_OPTION_ON = "__PICKUP_ON"
const PICKUP_OPTION_OFF = "__PICKUP_OFF"

type ShippingProps = {
  cart: HttpTypes.StoreCart
  availableShippingMethods: HttpTypes.StoreCartShippingOption[] | null
}

function formatAddress(address: HttpTypes.StoreCartAddress) {
  if (!address) {
    return ""
  }

  let ret = ""

  if (address.address_1) {
    ret += ` ${address.address_1}`
  }

  if (address.address_2) {
    ret += `, ${address.address_2}`
  }

  if (address.postal_code) {
    ret += `, ${address.postal_code} ${address.city}`
  }

  if (address.country_code) {
    ret += `, ${address.country_code.toUpperCase()}`
  }

  return ret
}

const Shipping: React.FC<ShippingProps> = ({
  cart,
  availableShippingMethods,
}) => {
  const _shippingMethods = availableShippingMethods?.filter(
    (sm) => (sm as unknown as { service_zone?: { fulfillment_set?: { type?: string; location?: { address: HttpTypes.StoreCartAddress } } } }).service_zone?.fulfillment_set?.type !== "pickup"
  )

  const _pickupMethods = availableShippingMethods?.filter(
    (sm) => (sm as unknown as { service_zone?: { fulfillment_set?: { type?: string; location?: { address: HttpTypes.StoreCartAddress } } } }).service_zone?.fulfillment_set?.type === "pickup"
  )

  const calculatedIdsKey =
    _shippingMethods
      ?.filter((sm) => sm.price_type === "calculated")
      .map((sm) => sm.id)
      .join(",") ?? ""
  const pickupIdsKey = _pickupMethods?.map((m) => m.id).join(",") ?? ""
  const serverShippingMethodId =
    cart.shipping_methods?.at(-1)?.shipping_option_id || null

  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingPrices, setIsLoadingPrices] = useState(
    Boolean(calculatedIdsKey)
  )

  const [showPickupOptions, setShowPickupOptions] =
    useState<string>(PICKUP_OPTION_OFF)
  const [calculatedPricesMap, setCalculatedPricesMap] = useState<
    Record<string, number>
  >({})
  const [error, setError] = useState<string | null>(null)
  const [shippingMethodId, setShippingMethodId] = useState<string | null>(
    serverShippingMethodId
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "delivery"

  const hasPickupOptions = !!_pickupMethods?.length

  useEffect(() => {
    if (!calculatedIdsKey) {
      setIsLoadingPrices(false)
      return
    }

    let cancelled = false
    setIsLoadingPrices(true)
    const ids = calculatedIdsKey.split(",").filter(Boolean)

    Promise.allSettled(
      ids.map((id) => calculatePriceForShippingOption(id, cart.id))
    )
      .then((res) => {
        if (cancelled) return
        const pricesMap: Record<string, number> = {}
        res
          .filter((r) => r.status === "fulfilled")
          .forEach((p) => {
            if (p.value?.id) {
              pricesMap[p.value.id] = p.value.amount ?? 0
            }
          })
        setCalculatedPricesMap(pricesMap)
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingPrices(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [calculatedIdsKey, cart.id])

  useEffect(() => {
    if (
      shippingMethodId &&
      pickupIdsKey.split(",").filter(Boolean).includes(shippingMethodId)
    ) {
      setShowPickupOptions(PICKUP_OPTION_ON)
    }
  }, [pickupIdsKey, shippingMethodId])

  useEffect(() => {
    if (!isLoading) {
      setShippingMethodId(serverShippingMethodId)
    }
  }, [serverShippingMethodId, isLoading])

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleSubmit = () => {
    router.push(pathname + "?step=payment", { scroll: false })
  }

  const handleSetShippingMethod = async (
    id: string,
    variant: "shipping" | "pickup"
  ) => {
    setError(null)

    if (variant === "pickup") {
      setShowPickupOptions(PICKUP_OPTION_ON)
    } else {
      setShowPickupOptions(PICKUP_OPTION_OFF)
    }

    let currentId: string | null = null
    setIsLoading(true)
    setShippingMethodId((prev) => {
      currentId = prev
      return id
    })

    await setShippingMethod({ cartId: cart.id, shippingMethodId: id })
      .catch((err) => {
        setShippingMethodId(currentId)

        setError(checkoutErrorMessage(err, "Could not set the shipping method."))
      })
      .finally(() => {
        setIsLoading(false)
      })
  }

  useEffect(() => {
    setError(null)
  }, [isOpen])

  return (
    <section className="bg-paper">
      <EditorialStepHeader
        title="Delivery"
        isComplete={!isOpen && (cart.shipping_methods?.length ?? 0) > 0}
        isInactive={!isOpen && cart.shipping_methods?.length === 0}
        showEdit={
          !isOpen &&
          !!cart?.shipping_address &&
          !!cart?.billing_address &&
          !!cart?.email
        }
        onEdit={handleEdit}
        editTestId="edit-delivery-button"
      />
      {isOpen ? (
        <>
          <ShippingPriceNudge
            variant="inline"
            cart={cart}
            shippingOptions={availableShippingMethods ?? []}
            className="mb-6 small:hidden"
          />
          <div className="grid">
            <div className="flex flex-col gap-1 mb-4">
              <span className="font-sans text-sm font-medium text-ink">
                Shipping method
              </span>
              <span className="font-sans text-sm text-ink-muted">
                How would you like your order delivered?
              </span>
            </div>
            <div data-testid="delivery-options-container">
              <div className="pb-6 pt-1">
                {hasPickupOptions && (
                  <RadioGroup
                    value={showPickupOptions}
                    onChange={(_value) => {
                      const id = _pickupMethods.find(
                        (option) => !option.insufficient_inventory
                      )?.id

                      if (id) {
                        handleSetShippingMethod(id, "pickup")
                      }
                    }}
                  >
                    <Radio
                      value={PICKUP_OPTION_ON}
                      data-testid="delivery-option-radio"
                      className={clx(
                        "flex min-h-[56px] items-center justify-between gap-4 cursor-pointer py-4 px-5 mb-2.5 border rounded-none transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                        showPickupOptions === PICKUP_OPTION_ON
                          ? "border-ink/60 bg-paper-deep"
                          : "border-mist-strong hover:border-ink/60"
                      )}
                    >
                      <div className="flex items-center gap-x-4">
                        <EditorialRadioDot
                          checked={showPickupOptions === PICKUP_OPTION_ON}
                        />
                        <span className="font-sans text-sm text-ink">
                          Pick up your order
                        </span>
                      </div>
                      <span className="text-sm text-ink-soft tabular-nums">
                        -
                      </span>
                    </Radio>
                  </RadioGroup>
                )}
                <RadioGroup
                  value={shippingMethodId}
                  onChange={(v) => {
                    if (v) {
                      return handleSetShippingMethod(v, "shipping")
                    }
                  }}
                >
                  {_shippingMethods?.map((option) => {
                    const isDisabled =
                      option.price_type === "calculated" &&
                      !isLoadingPrices &&
                      typeof calculatedPricesMap[option.id] !== "number"

                    return (
                      <Radio
                        key={option.id}
                        value={option.id}
                        data-testid="delivery-option-radio"
                        disabled={isDisabled}
                        className={clx(
                          "flex min-h-[56px] items-center justify-between gap-4 py-4 px-5 mb-2.5 border rounded-none transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                          isDisabled
                            ? "border-mist-strong opacity-50 cursor-not-allowed"
                            : option.id === shippingMethodId
                              ? "border-ink/60 cursor-pointer bg-paper-deep"
                              : "border-mist-strong hover:border-ink/60 cursor-pointer"
                        )}
                      >
                        <div className="flex items-center gap-x-4">
                          <EditorialRadioDot
                            checked={option.id === shippingMethodId}
                          />
                          <span className="font-sans text-sm text-ink">
                            {option.name}
                          </span>
                        </div>
                        <span className="text-sm text-ink tabular-nums">
                          {option.price_type === "flat" ? (
                            convertToLocale({ labelCurrency: true, 
                              amount: option.amount!,
                              currency_code: cart?.currency_code,
                            })
                          ) : calculatedPricesMap[option.id] ? (
                            convertToLocale({ labelCurrency: true, 
                              amount: calculatedPricesMap[option.id],
                              currency_code: cart?.currency_code,
                            })
                          ) : isLoadingPrices ? (
                            <Loader />
                          ) : (
                            "-"
                          )}
                        </span>
                      </Radio>
                    )
                  })}
                </RadioGroup>
              </div>
            </div>
          </div>

          {showPickupOptions === PICKUP_OPTION_ON && (
            <div className="grid">
              <div className="flex flex-col gap-1 mb-4">
                <span className="font-sans text-sm font-medium text-ink">
                  Store
                </span>
                <span className="font-sans text-sm text-ink-muted">
                  Choose a store near you
                </span>
              </div>
              <div data-testid="delivery-options-container">
                <div className="pb-6 pt-1">
                  <RadioGroup
                    value={shippingMethodId}
                    onChange={(v) => {
                      if (v) {
                        return handleSetShippingMethod(v, "pickup")
                      }
                    }}
                  >
                    {_pickupMethods?.map((option) => {
                      return (
                        <Radio
                          key={option.id}
                          value={option.id}
                          disabled={option.insufficient_inventory}
                          data-testid="delivery-option-radio"
                          className={clx(
                            "flex min-h-[56px] items-center justify-between gap-4 py-4 px-5 mb-2.5 border rounded-none transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                            option.insufficient_inventory
                              ? "border-mist-strong opacity-50 cursor-not-allowed"
                              : option.id === shippingMethodId
                                ? "border-ink/60 cursor-pointer bg-paper-deep"
                                : "border-mist-strong hover:border-ink/60 cursor-pointer"
                          )}
                        >
                          <div className="flex items-start gap-x-4">
                            <EditorialRadioDot
                              checked={option.id === shippingMethodId}
                            />
                            <div className="flex flex-col">
                              <span className="font-sans text-sm text-ink">
                                {option.name}
                              </span>
                              <span className="font-sans text-xs text-ink-muted mt-0.5">
                                {formatAddress(
                                  (option as unknown as { service_zone?: { fulfillment_set?: { location?: { address: HttpTypes.StoreCartAddress } } } }).service_zone?.fulfillment_set?.location
                                    ?.address as HttpTypes.StoreCartAddress
                                )}
                              </span>
                            </div>
                          </div>
                          <span className="text-sm text-ink tabular-nums">
                            {convertToLocale({ labelCurrency: true, 
                              amount: option.amount!,
                              currency_code: cart?.currency_code,
                            })}
                          </span>
                        </Radio>
                      )
                    })}
                  </RadioGroup>
                </div>
              </div>
            </div>
          )}

          <div>
            <ErrorMessage
              error={error}
              data-testid="delivery-option-error-message"
            />
            <EditorialButton
              size="large"
              className="mt-4"
              onClick={handleSubmit}
              isLoading={isLoading}
              disabled={!cart.shipping_methods?.[0]}
              data-testid="submit-delivery-option-button"
            >
              Continue to payment
            </EditorialButton>
          </div>
        </>
      ) : (
        <div className="font-sans text-sm text-ink-soft">
          {cart && (cart.shipping_methods?.length ?? 0) > 0 && (
            <div className="flex flex-col">
              <p className="label-eyebrow mb-1.5">Method</p>
              <p>
                {cart.shipping_methods!.at(-1)!.name}{" "}
                <span className="text-ink">
                  {convertToLocale({ labelCurrency: true, 
                    amount: cart.shipping_methods!.at(-1)!.amount!,
                    currency_code: cart?.currency_code,
                  })}
                </span>
              </p>
            </div>
          )}
        </div>
      )}
      <EditorialDivider className="mt-8" />
    </section>
  )
}

export default Shipping
