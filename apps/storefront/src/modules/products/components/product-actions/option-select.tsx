import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import React from "react"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  disabled: boolean
  /** Optional caption under each value, e.g. "15 bowls". */
  captions?: Record<string, string | undefined>
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  current,
  updateOption,
  title,
  captions,
  "data-testid": dataTestId,
  disabled,
}) => {
  const values = (option.values ?? []).map((v) => v.value)
  const many = values.length > 3

  return (
    <fieldset className="flex flex-col gap-y-2">
      <legend className="label-eyebrow mb-1.5">{title}</legend>
      <div
        className={clx(
          "grid gap-px bg-mist border border-mist-strong",
          many ? "grid-cols-2 xsmall:grid-cols-3" : "grid-cols-2"
        )}
        data-testid={dataTestId}
      >
        {values.map((v) => {
          const selected = v === current
          return (
            <button
              type="button"
              onClick={() => updateOption(option.id, v)}
              key={v}
              aria-pressed={selected}
              className={clx(
                "flex flex-col items-start gap-0.5 px-3 py-2.5 small:px-4 small:py-3 text-left transition-colors disabled:opacity-50",
                selected
                  ? "bg-ink text-paper-light"
                  : "bg-paper-light text-ink hover:bg-paper-deep"
              )}
              disabled={disabled}
              data-testid="option-button"
            >
              <span className="font-mono text-xs uppercase tracking-[0.12em]">
                {v}
              </span>
              {captions?.[v] && (
                <span
                  className={clx(
                    "text-[11px] leading-snug",
                    selected ? "text-paper-light/75" : "text-ink-muted"
                  )}
                >
                  {captions[v]}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export default OptionSelect
