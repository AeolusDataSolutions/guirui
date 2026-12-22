"use client"

import { logCommerceFailure } from "@lib/util/medusa-error"
import { ChevronDownMini } from "@medusajs/icons"
import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import clsx from "clsx"
import { useEffect, useState } from "react"

type OptionsPickerProps = {
  selectedValueIds: string[]
  setOptionValueIds: (valueIds: string[]) => void
}

const OptionsPicker = ({
  selectedValueIds,
  setOptionValueIds,
}: OptionsPickerProps) => {
  const [options, setOptions] = useState<HttpTypes.StoreProductOption[]>([])

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const response = await sdk.client.fetch<{
          product_options?: HttpTypes.StoreProductOption[]
        }>("/store/product-options", {
          method: "GET",
          query: {
            is_exclusive: false,
            fields: "*values",
          },
        })

        if (response?.product_options) {
          setOptions(response.product_options)
        }
      } catch (error) {
        logCommerceFailure("productOptions", error)
      }
    }

    fetchOptions()
  }, [])

  if (!options.length) {
    return null
  }

  return (
    <div className="flex flex-col border-t border-mist">
      {options.map((option) => {
        const values =
          option.values
            ?.map((value) => ({
              id: value.id,
              label: value.value,
            }))
            .filter(
              (value): value is { id: string; label: string } =>
                !!value.id && !!value.label
            ) || []

        if (!values.length) {
          return null
        }

        const toggleValue = (valueId: string) => {
          const isSelected = selectedValueIds.includes(valueId)
          const nextSelections = isSelected
            ? selectedValueIds.filter((id) => id !== valueId)
            : [...selectedValueIds, valueId]

          setOptionValueIds(Array.from(new Set(nextSelections)))
        }

        const selectedCount = values.filter((value) =>
          selectedValueIds.includes(value.id)
        ).length

        return (
          <details
            key={option.id}
            open
            className="group border-b border-mist py-4"
          >
            <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center gap-2 cursor-pointer select-none py-1">
              <ChevronDownMini
                aria-hidden="true"
                className="text-ink-muted -rotate-90 group-open:rotate-0 transition-transform duration-150 shrink-0"
              />
              <span className="label-eyebrow text-ink">
                {option.title || "Option"}
              </span>
              {selectedCount > 0 && (
                <span className="font-mono text-[10px] text-matcha-dark tabular-nums">
                  ({selectedCount})
                </span>
              )}
            </summary>

            <div className="pt-3 flex flex-wrap gap-2">
              {values.map((value) => {
                const isSelected = selectedValueIds.includes(value.id)

                return (
                  <button
                    key={value.id}
                    type="button"
                    onClick={() => toggleValue(value.id)}
                    className={clsx(
                      "border text-xs font-mono px-3 py-2 flex items-center transition-colors",
                      isSelected
                        ? "border-ink bg-ink text-paper-light"
                        : "border-mist-strong bg-paper-light text-ink-soft hover:border-ink hover:text-ink"
                    )}
                    aria-pressed={isSelected}
                  >
                    {value.label}
                  </button>
                )
              })}
            </div>
          </details>
        )
      })}
    </div>
  )
}

export default OptionsPicker
