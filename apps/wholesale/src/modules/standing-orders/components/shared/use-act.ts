"use client"

import type { ActionResult } from "@/lib/data/standing-orders"
import { useRouter } from "next/navigation"
import { useState } from "react"

export type Status = { scope: string; kind: "ok" | "error"; text: string }

export type Act = <T>(
  scope: string,
  work: () => Promise<ActionResult<T>>,
  doneText: string,
  busyKey?: string
) => Promise<boolean>

/**
 * Runs a change on a standing order. On success the page is refreshed and the
 * done text is announced; on failure the backend's words for buyers, or the
 * generic text, are. Answers whether it worked.
 */
export function useAct(genericError: string) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [status, setStatus] = useState<Status | null>(null)

  const act: Act = async (scope, work, doneText, busyKey = scope) => {
    setBusy(busyKey)
    setStatus(null)
    try {
      const result = await work()
      if (result.ok) {
        setStatus({ scope, kind: "ok", text: doneText })
        router.refresh()
        // The button that was pressed may be gone after the refresh: keep
        // keyboard focus on the announcement of what happened.
        requestAnimationFrame(() =>
          document.getElementById(`standing-order-status-${scope}`)?.focus()
        )
        return true
      }
      setStatus({ scope, kind: "error", text: result.message ?? genericError })
      return false
    } catch {
      setStatus({ scope, kind: "error", text: genericError })
      return false
    } finally {
      setBusy(null)
    }
  }

  return { act, busy, status }
}
