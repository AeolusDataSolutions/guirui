"use client"

import { useEffect, useState } from "react"

import {
  formatOrderDate,
  SERVER_FALLBACK_TIME_ZONE,
} from "@lib/util/order-date"

type LocalDateProps = {
  value: string | Date | null | undefined
  "data-testid"?: string
}

/**
 * Shows a date in the shopper's own time zone. The server render (and the
 * first client render, so hydration matches) uses a fixed fallback zone;
 * after mount it switches to the browser's zone.
 */
const LocalDate = ({ value, "data-testid": testId }: LocalDateProps) => {
  const [text, setText] = useState(() =>
    formatOrderDate(value, SERVER_FALLBACK_TIME_ZONE)
  )

  useEffect(() => {
    setText(formatOrderDate(value))
  }, [value])

  if (!text) {
    return null
  }

  const iso = new Date(value as string | Date).toISOString()
  return (
    <time dateTime={iso} data-testid={testId}>
      {text}
    </time>
  )
}

export default LocalDate
