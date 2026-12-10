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
  /** "compact" is a 32px stepper for summary rows. */
  size?: "default" | "compact"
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
  size = "default",
}: QuantityStepperProps) => {
  const compact = size === "compact"
  const buttonClass = clx(
    "h-full text-ink enabled:hover:bg-paper-deep disabled:opacity-40",
    compact ? "w-8" : "w-11"
  )

  return (
    <div
      className={clx(
        "inline-flex items-center border border-mist",
        compact ? "h-8" : "h-control",
        className
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= 1}
        className={buttonClass}
      >
        −
      </button>
      <output
        aria-label={outputLabel}
        className={clx(
          "text-center text-sm tabular-nums",
          compact ? "min-w-7" : "min-w-9"
        )}
      >
        {value}
      </output>
      <button
        type="button"
        aria-label={increaseLabel}
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        className={buttonClass}
      >
        +
      </button>
    </div>
  )
}

export default QuantityStepper
