import type { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (id: string, value: string) => void
  title: string
  disabled: boolean
  "data-testid"?: string
}

export default function OptionSelect({
  option,
  current,
  updateOption,
  title,
  "data-testid": dataTestId,
  disabled,
}: OptionSelectProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">{title}</legend>
      <div className="flex flex-wrap gap-2" data-testid={dataTestId}>
        {(option.values ?? []).map(({ value }) => (
          <button
            type="button"
            onClick={() => updateOption(option.id, value)}
            key={value}
            aria-pressed={value === current}
            className={clx(
              "min-h-11 rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50",
              value === current
                ? "border-ink bg-ink text-paper-light"
                : "border-mist-strong text-ink hover:border-ink"
            )}
            disabled={disabled}
            data-testid="option-button"
          >
            {value}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
