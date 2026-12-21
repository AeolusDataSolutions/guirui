"use client"

import { captureEvent } from "@/lib/analytics/posthog"
import { usePathname } from "next/navigation"
import { useReportWebVitals } from "next/web-vitals"
import { useCallback, useEffect, useRef } from "react"

export default function PostHogProvider() {
  const pathname = usePathname()
  const initialPath = useRef(pathname)
  const report = useCallback(({ name, value }: { name: string; value: number }) => {
    // A document's metrics can arrive after navigation to a different page.
    if (window.location.pathname !== initialPath.current) return
    captureEvent("web_vital", {
      name,
      value,
      viewport: window.innerWidth < 768 ? "mobile" : "desktop",
    })
  }, [])
  useReportWebVitals(report)

  useEffect(() => {
    // Read the browser location after rewrites, including outreach aliases.
    const path = window.location.pathname
    if (path !== initialPath.current) initialPath.current = ""
    if (/^\/(us|ca)\/account$/.test(path) &&
        new URLSearchParams(window.location.search).get("application") === "received") {
      captureEvent("application_received")
      return
    }
    const timer = window.setTimeout(() => {
      if (window.location.pathname === path) captureEvent("$pageview")
    }, 0)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return null
}
