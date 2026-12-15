"use client"

import { useSyncExternalStore } from "react"

import {
  formatOrderDate,
  SERVER_FALLBACK_TIME_ZONE,
} from "@/lib/util/order-date"

type LocalDateProps = {
  value: string | Date | null | undefined
  "data-testid"?: string
}

const emptySubscribe = () => () => {}

/**
 * Shows a date in the buyer's own time zone. The server render uses a fixed
 * fallback zone and switches cleanly to the browser's zone on the client.
 */
const LocalDate = ({ value, "data-testid": testId }: LocalDateProps) => {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const text = isClient
    ? formatOrderDate(value)
    : formatOrderDate(value, SERVER_FALLBACK_TIME_ZONE)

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
