"use client"

import type { ActionResult } from "@/lib/data/standing-orders"
import { useRouter } from "next/navigation"
import { useState } from "react"

export type Status = { scope: string; kind: "ok" | "error"; text: string }

export type Act = <T>(
  scope: string,
  work: () => Promise<ActionResult<T>>,
  doneText: string
) => Promise<boolean>

/**
 * Runs a change on a standing order. On success the page is refreshed and the
 * done text is announced; on failure the backend's words for buyers, or the
 * generic text, are. Answers whether it worked.
 */
export function useAct(genericError: string) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)

  const act: Act = async (scope, work, doneText) => {
    setPending(true)
    setStatus(null)
    try {
      const result = await work()
      if (result.ok) {
        setStatus({ scope, kind: "ok", text: doneText })
        router.refresh()
        return true
      }
      setStatus({ scope, kind: "error", text: result.message ?? genericError })
      return false
    } catch {
      setStatus({ scope, kind: "error", text: genericError })
      return false
    } finally {
      setPending(false)
    }
  }

  return { act, pending, status, clear: () => setStatus(null) }
}
