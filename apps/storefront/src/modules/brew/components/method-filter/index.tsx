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
              className={`border-rule border-ink px-4 py-2 font-mono text-xs uppercase tracking-label transition-colors ${
                pressed ? "bg-ink text-paper" : "bg-transparent text-ink hover:bg-ink hover:text-paper"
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
