"use client"

import { captureEvent } from "@lib/analytics/posthog"
import { useEffect, useRef } from "react"

export default function CheckoutTracker({
  currencyCode,
  itemCount,
  hasSubscription,
}: {
  currencyCode: string
  itemCount: number
  hasSubscription: boolean
}) {
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    captureEvent("begin_checkout", {
      currency_code: currencyCode,
      item_count: itemCount,
      has_subscription: hasSubscription,
    })
  }, [currencyCode, itemCount, hasSubscription])

  return null
}
