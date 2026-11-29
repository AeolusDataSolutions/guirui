"use client"

import { clx } from "@modules/common/components/ui"
import { useId } from "react"

type SortItem = {
  value: string
  label: string
}

type EditorialSortRadioProps = {
  title: string
  items: SortItem[]
  value: string
  handleChange: (value: string) => void
  "data-testid"?: string
}

export default function EditorialSortRadio({
  title,
  items,
  value,
  handleChange,
  "data-testid": dataTestId,
}: EditorialSortRadioProps) {
  const groupName = useId()

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="label-eyebrow">{title}</legend>
      <div className="flex flex-col gap-1.5" data-testid={dataTestId}>
        {items.map((item) => {
          const active = item.value === value
          const inputId = `${groupName}-${item.value}`
          return (
            <label
              key={item.value}
              htmlFor={inputId}
              className={clx(
                "flex items-center gap-2.5 py-1 text-sm cursor-pointer transition-colors",
                active ? "text-ink font-medium" : "text-ink-muted hover:text-ink"
              )}
              data-testid="radio-label"
              data-active={active}
            >
              <input
                type="radio"
                id={inputId}
                name={groupName}
                value={item.value}
                checked={active}
                onChange={() => handleChange(item.value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={clx(
                  "h-1.5 w-1.5 rounded-full transition-colors shrink-0",
                  active ? "bg-matcha-dark" : "bg-mist-strong"
                )}
              />
              <span>{item.label}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
