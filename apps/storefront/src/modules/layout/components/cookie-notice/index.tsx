"use client"

import {
  getShippingNudgeVisible,
  subscribeShippingNudge,
} from "@lib/util/shipping-nudge"
import { Button, clx } from "@modules/common/components/ui"
import { usePathname } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"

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
        "fixed inset-x-4 z-40 flex items-center gap-3 rounded-none border border-mist bg-paper p-4 text-ink small:inset-x-auto small:right-5 small:w-96 motion-safe:transition-opacity motion-safe:duration-300",
        {
          "bottom-32": onProductPage,
          "bottom-4": !onProductPage,
          "small:bottom-60": nudgeVisible,
          "small:bottom-5": !nudgeVisible,
          "opacity-0": !entered,
          "opacity-100": entered,
        }
      )}
    >
      {/* True only while NEXT_PUBLIC_KLAVIYO_COMPANY_ID is unset, so the Klaviyo script in app/layout.tsx stays off.
          Enabling it makes this line false; reword the copy before turning it on. */}
      <p className="text-storefront-small">
        No tracking cookies here, only matcha and wholesomeness.
      </p>

      <Button
        type="button"
        className="shrink-0 min-h-9 px-4 text-xs tracking-[0.1em] small:min-h-control small:px-6 small:text-[13px] small:tracking-label"
        onClick={acknowledge}
      >
        Acknowledge
      </Button>
    </section>
  )
}
