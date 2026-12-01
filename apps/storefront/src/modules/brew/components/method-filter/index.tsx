"use client"

import { type PrepMethod, type PrepTemperature } from "@lib/preparation"
import MethodCard from "@modules/brew/components/method-card"
import { TEMPERATURE_LABELS } from "@modules/brew/components/method-card/labels"
import { useState } from "react"

type Filter = "all" | PrepTemperature

const ORDER: PrepTemperature[] = ["hot", "iced", "latte", "evening"]

/** Filter chips and a grid of method cards. */
export default function MethodFilter({ methods }: { methods: PrepMethod[] }) {
  const [active, setActive] = useState<Filter>("all")

  const chips: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    ...ORDER.filter((t) => methods.some((m) => m.temperature === t)).map((t) => ({
      value: t,
      label: TEMPERATURE_LABELS[t],
    })),
  ]
  const visible =
    active === "all" ? methods : methods.filter((m) => m.temperature === active)

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Filter methods" className="flex flex-wrap gap-2">
        {chips.map(({ value, label }) => {
          const pressed = value === active
          return (
            <button
              key={value}
              type="button"
              aria-pressed={pressed}
              onClick={() => setActive(value)}
              className={`min-h-11 px-3 text-storefront-small motion-safe:transition-colors ${
                pressed
                  ? "bg-paper-deep text-ink underline underline-offset-4"
                  : "text-ink-muted hover:bg-paper-deep hover:text-ink"
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
      <ul className="grid grid-cols-1 gap-6 small:grid-cols-2 large:grid-cols-3">
        {visible.map((method) => (
          <li key={method.id}>
            <MethodCard method={method} />
          </li>
        ))}
      </ul>
    </div>
  )
}
