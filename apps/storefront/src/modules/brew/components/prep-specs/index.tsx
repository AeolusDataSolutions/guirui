import { formatRange, formatTemp, type PrepStep } from "@lib/preparation"
import React from "react"

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg
    aria-hidden="true"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="square"
    className="shrink-0"
  >
    {children}
  </svg>
)

const ScoopIcon = () => (
  <Icon>
    <path d="M4 20 14 10" />
    <path d="M12 6c3-3 8-1 8 3-4 3-7 2-8-3Z" />
  </Icon>
)
const DropletIcon = () => (
  <Icon>
    <path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" />
  </Icon>
)
const ThermometerIcon = () => (
  <Icon>
    <path d="M10 4a2 2 0 0 1 4 0v10.5a4 4 0 1 1-4 0Z" />
    <path d="M12 9v8" />
  </Icon>
)
const TimerIcon = () => (
  <Icon>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l3 2M9 2h6" />
  </Icon>
)
const CupIcon = () => (
  <Icon>
    <path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5Z" />
    <path d="M17 10h2a2 2 0 0 1 0 4h-2" />
  </Icon>
)

type Item = { key: string; icon: React.ReactNode; text: string }

/** The measured amounts for one preparation step, as a compact icon list. */
export default function PrepSpecs({ step }: { step: PrepStep }) {
  const items: Item[] = []

  if (step.grams !== undefined) {
    const grams = formatRange(step.grams, "g")
    items.push({
      key: "grams",
      icon: <ScoopIcon />,
      text: step.scoop ? `${grams} · ${step.scoop}` : grams,
    })
  }
  if (step.waterMl !== undefined) {
    items.push({
      key: "water",
      icon: <DropletIcon />,
      text: `${formatRange(step.waterMl, "ml")} water`,
    })
  }
  if (step.tempC !== undefined) {
    items.push({ key: "temp", icon: <ThermometerIcon />, text: formatTemp(step.tempC) })
  }
  if (step.seconds !== undefined) {
    items.push({ key: "time", icon: <TimerIcon />, text: formatRange(step.seconds, "s") })
  }
  if (step.milkMl !== undefined) {
    items.push({ key: "milk", icon: <CupIcon />, text: `${step.milkMl} ml milk` })
  }

  if (!items.length) {
    return null
  }

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-ink text-storefront-small">
      {items.map((item) => (
        <li key={item.key} className="inline-flex items-center gap-1.5">
          {item.icon}
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  )
}
