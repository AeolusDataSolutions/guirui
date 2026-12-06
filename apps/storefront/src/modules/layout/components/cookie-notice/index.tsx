"use client"

import {
  getShippingNudgeVisible,
  subscribeShippingNudge,
} from "@lib/util/shipping-nudge"
import { clx } from "@modules/common/components/ui"
import { usePathname } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import posthog from "posthog-js"

export type PostHogPerson = {
  id: string
  email?: string
  firstName?: string
  lastName?: string
}

export const isPostHogConfigured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim() &&
      process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim()
  )

export const PostHogIdentify = ({ person }: { person: PostHogPerson }) => {
  useEffect(() => {
    if (!isPostHogConfigured()) {
      return
    }

    posthog.identify(person.id, {
      email: person.email,
      first_name: person.firstName,
      last_name: person.lastName,
    })
  }, [person.email, person.firstName, person.id, person.lastName])

  return null
}

const STORAGE_KEY = "guirui-cookie-notice"

type Status = "checking" | "visible" | "hidden"

const readAcknowledged = (): boolean => {
  try {
    if (window.localStorage.getItem(STORAGE_KEY) === "1") {
      return true
    }
  } catch {
    // Storage can be unavailable (privacy modes); fall back to sessionStorage.
  }

  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

const writeAcknowledged = (): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1")
    return
  } catch {
    // Storage can be unavailable or full; fall back to sessionStorage for this tab.
  }

  try {
    window.sessionStorage.setItem(STORAGE_KEY, "1")
  } catch {
    // Storage can be unavailable; the notice still closes for this page view.
  }
}

const getServerNudgeVisible = () => false

export default function CookieNotice() {
  const [status, setStatus] = useState<Status>("checking")
  const [entered, setEntered] = useState(false)
  const pathname = usePathname()
  const nudgeVisible = useSyncExternalStore(
    subscribeShippingNudge,
    getShippingNudgeVisible,
    getServerNudgeVisible
  )

  useEffect(() => {
    setStatus(readAcknowledged() ? "hidden" : "visible")

    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY) {
        return
      }
      if (event.newValue === "1" || readAcknowledged()) {
        setStatus("hidden")
      }
    }

    const onPageShow = () => {
      if (readAcknowledged()) {
        setStatus("hidden")
      }
    }

    window.addEventListener("storage", onStorage)
    window.addEventListener("pageshow", onPageShow)

    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("pageshow", onPageShow)
    }
  }, [])

  useEffect(() => {
    if (status !== "visible") {
      return
    }

    const frame = requestAnimationFrame(() => setEntered(true))

    return () => cancelAnimationFrame(frame)
  }, [status])

  if (status !== "visible") {
    return null
  }

  const onProductPage = pathname?.includes("/products/")

  const acknowledge = () => {
    writeAcknowledged()
    setStatus("hidden")
  }

  return (
    <section
      aria-label="Cookie notice"
      className={clx(
        "fixed inset-x-3 z-40 items-center justify-between gap-4 rounded-none border border-mist bg-paper py-2.5 pl-4 pr-2 text-ink shadow-[0_12px_32px_-16px_rgba(52,53,42,0.35)] small:inset-x-auto small:left-6 small:max-w-sm motion-safe:transition-[opacity,transform] motion-safe:duration-300",
        {
          "bottom-32": onProductPage,
          "bottom-3": !onProductPage,
          // Lift above the full-width shipping strip on desktop.
          "small:bottom-20": nudgeVisible,
          "small:bottom-6": !nudgeVisible,
          // On phones the cart card owns the corner; show this once it is gone.
          "hidden small:flex": nudgeVisible,
          flex: !nudgeVisible,
          "opacity-0 translate-y-2": !entered,
          "opacity-100 translate-y-0": entered,
        }
      )}
    >
      <p className="text-[13px] leading-snug text-ink-muted">
        No tracking cookies here, only matcha and wholesomeness.
      </p>

      <button
        type="button"
        className="inline-flex min-h-10 shrink-0 items-center px-2 text-xs font-medium uppercase tracking-label text-ink underline decoration-mist underline-offset-4 hover:decoration-ink"
        onClick={acknowledge}
      >
        Got it
      </button>
    </section>
  )
}
