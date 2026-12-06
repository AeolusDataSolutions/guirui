"use client"

import { initPostHog, isPostHogConfigured } from "@/lib/analytics/posthog"
import { useEffect } from "react"

export default function PostHogProvider() {
  useEffect(() => {
    if (!isPostHogConfigured()) return
    void initPostHog()
  }, [])

  return null
}
