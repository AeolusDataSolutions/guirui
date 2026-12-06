"use client"

import {
  capturePageview,
  initPostHog,
  isPostHogConfigured,
} from "@/lib/analytics/posthog"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useRef } from "react"

export default function PostHogProvider() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastUrlRef = useRef<string>("")

  useEffect(() => {
    if (!isPostHogConfigured() || !pathname) return

    const search = searchParams?.toString()
    const url = `${window.location.origin}${pathname}${search ? `?${search}` : ""}`
    if (lastUrlRef.current === url) return
    lastUrlRef.current = url

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }

    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(
        () => {
          void initPostHog().then(() => capturePageview(url))
        },
        { timeout: 1500 }
      )
      return () => win.cancelIdleCallback?.(id)
    }

    const timer = window.setTimeout(() => {
      void initPostHog().then(() => capturePageview(url))
    }, 1)
    return () => window.clearTimeout(timer)
  }, [pathname, searchParams])

  return null
}
