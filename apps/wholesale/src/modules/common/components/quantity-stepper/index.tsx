"use client"

import { clx } from "@medusajs/ui"
import type React from "react"

type QuantityStepperProps = {
  value: string | number
  numericValue: number
  min?: number
  max?: number
  disabled?: boolean
  name?: string
  decreaseLabel?: string
  increaseLabel?: string
  inputLabel?: string
  onDecrement: () => void
  onIncrement: () => void
  onInputChange?: (value: string) => void
  onInputBlur?: (value: number) => void
  onInputKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
  className?: string
  size?: "default" | "compact"
}

/**
 * Unified editorial quantity stepper matching the retail storefront control
 * while keeping direct numeric entry for higher B2B wholesale quantities.
 */
const QuantityStepper = ({
  value,
  numericValue,
  min = 1,
  max = Infinity,
  disabled = false,
  name,
  decreaseLabel = "Decrease quantity",
  increaseLabel = "Increase quantity",
  inputLabel = "Quantity",
  onDecrement,
  onIncrement,
  onInputChange,
  onInputBlur,
  onInputKeyDown,
  className,
  size = "default",
}: QuantityStepperProps) => {
  const compact = size === "compact"
  const buttonClass = clx(
    "flex h-full items-center justify-center text-ink transition-colors enabled:hover:bg-paper-deep disabled:opacity-40",
    compact ? "w-8" : "w-10"
  )

  return (
    <div
      className={clx(
        "inline-flex items-center border border-mist bg-paper",
        compact ? "h-8" : "h-control",
        className
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        onClick={onDecrement}
        disabled={disabled || numericValue <= min}
        className={buttonClass}
      >
        −
      </button>
      {onInputChange ? (
        <input
          name={name}
          aria-label={inputLabel}
          type="number"
          min={min}
          max={Number.isFinite(max) ? max : undefined}
          value={value}
          disabled={disabled}
          onChange={(e) => onInputChange(e.target.value)}
          onBlur={
            onInputBlur ? (e) => onInputBlur(Number(e.target.value)) : undefined
          }
          onKeyDown={onInputKeyDown}
          className={clx(
            "h-full bg-transparent text-center text-sm text-ink tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
            compact ? "w-10" : "w-11"
          )}
        />
      ) : (
        <output
          aria-label={inputLabel}
          className={clx(
            "text-center text-sm text-ink tabular-nums",
            compact ? "min-w-7" : "min-w-9"
          )}
        >
          {value}
        </output>
      )}
      <button
        type="button"
        aria-label={increaseLabel}
        onClick={onIncrement}
        disabled={disabled || numericValue >= max}
        className={buttonClass}
      >
        +
      </button>
    </div>
  )
}

export default QuantityStepper
