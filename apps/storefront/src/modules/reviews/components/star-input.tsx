"use client"

import { clx } from "@modules/common/components/ui"
import { useId, useState } from "react"

type StarInputProps = {
  name?: string
  defaultValue?: number
  label: string
  required?: boolean
  className?: string
}

const STARS = [1, 2, 3, 4, 5] as const
const STAR_PATH =
  "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"

/**
 * Radio group of five stars. Arrow keys move and select, as with native radios.
 */
export default function StarInput({
  name = "rating",
  defaultValue,
  label,
  required = true,
  className,
}: StarInputProps) {
  const groupId = useId()
  const [value, setValue] = useState<number>(defaultValue ?? 0)

  return (
    <fieldset className={clx("flex flex-col gap-2", className)}>
      <legend className="label-eyebrow mb-1">{label}</legend>
      <div className="flex items-center gap-1" data-testid="star-input">
        {STARS.map((star) => {
          const id = `${groupId}-${star}`
          const filled = star <= value
          return (
            <label
              key={star}
              htmlFor={id}
              className="relative cursor-pointer p-1 focus-within:outline focus-within:outline-2 focus-within:outline-matcha"
            >
              <input
                id={id}
                type="radio"
                name={name}
                value={star}
                required={required}
                checked={value === star}
                onChange={() => setValue(star)}
                className="sr-only peer"
              />
              <span className="sr-only">
                {star} {star === 1 ? "star" : "stars"}
              </span>
              <svg
                width={32}
                height={32}
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
                className={clx(
                  "block",
                  filled ? "fill-matcha" : "fill-paper",
                  "stroke-ink"
                )}
                strokeWidth="1.2"
              >
                <path d={STAR_PATH} />
              </svg>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
