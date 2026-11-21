"use client"

import type { SubscriptionActionState } from "@lib/util/subscription-types"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

/**
 * Re-renders the current page after a form action succeeds. The account pages
 * read uncached customer data on the server, so the page needs a refresh to
 * show what the action changed.
 */
export default function useRefreshOnSuccess(
  state: SubscriptionActionState
): void {
  const router = useRouter()

  useEffect(() => {
    if (state.status === "success") {
      router.refresh()
    }
  }, [state, router])
}
