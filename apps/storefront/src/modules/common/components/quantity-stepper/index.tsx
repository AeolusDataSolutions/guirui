import { clx } from "@modules/common/components/ui"

type QuantityStepperProps = {
  value: number
  onChange: (quantity: number) => void
  max?: number
  disabled?: boolean
  decreaseLabel?: string
  increaseLabel?: string
  outputLabel?: string
  className?: string
}

/**
 * The PDP quantity stepper, shared by every surface that edits a cart
 * quantity. Decrease is disabled at 1, increase at `max`; callers pass
 * item-specific labels so each control is named for its line.
 */
const QuantityStepper = ({
  value,
  onChange,
  max = 10,
  disabled = false,
  decreaseLabel = "Decrease quantity",
  increaseLabel = "Increase quantity",
  outputLabel = "Quantity",
  className,
}: QuantityStepperProps) => {
  return (
    <div
      className={clx(
        "inline-flex h-control items-center border border-mist",
        className
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= 1}
        className="h-full w-11 text-ink enabled:hover:bg-paper-deep disabled:opacity-40"
      >
        −
      </button>
      <output aria-label={outputLabel} className="min-w-9 text-center text-sm tabular-nums">
        {value}
      </output>
      <button
        type="button"
        aria-label={increaseLabel}
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        className="h-full w-11 text-ink enabled:hover:bg-paper-deep disabled:opacity-40"
      >
        +
      </button>
    </div>
  )
}

export default QuantityStepper
