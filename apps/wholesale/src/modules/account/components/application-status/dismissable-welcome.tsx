"use client"

import X from "@/modules/common/icons/x"
import { useCallback, useSyncExternalStore } from "react"

const STORAGE_KEY = "guirui:wholesale:welcome-dismissed"

const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

const getSnapshot = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

const getServerSnapshot = () => false

export default function DismissableWelcome({
  children,
}: {
  children: React.ReactNode
}) {
  const dismissed = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  )

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1")
    } catch {
      // Ignore private browsing storage errors.
    }
    listeners.forEach((listener) => listener())
  }, [])

  if (dismissed) {
    return null
  }

  return (
    <section
      className="relative mb-8 border border-mist bg-paper-deep p-6 pr-14 sm:p-10 sm:pr-16"
      aria-live="polite"
      data-testid="application-status"
      data-status="approved"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss welcome message"
        className="nav-icon absolute right-3 top-3"
        data-testid="dismiss-welcome-button"
      >
        <X size={20} />
      </button>
      {children}
    </section>
  )
}
