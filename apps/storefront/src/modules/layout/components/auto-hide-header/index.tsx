"use client"

import { ReactNode, useEffect, useRef, useState } from "react"

/** Fire on `window` to bring the header back, e.g. when the cart popup opens. */
export const SHOW_HEADER_EVENT = "guirui:show-header"

// Ignore jitter from trackpads and iOS overscroll.
const DELTA = 6

const isKeyboardFocus = (el: Element | null) => {
  try {
    return !!el?.matches(":focus-visible")
  } catch {
    return false
  }
}

// Stay put while someone is tabbing through the header, or while one of its
// popovers (mobile menu, cart popup, mega-menu) is open: hiding would carry it away.
const mustStay = (header: HTMLElement | null) =>
  !!header &&
  ((header.contains(document.activeElement) &&
    isKeyboardFocus(document.activeElement)) ||
    !!header.querySelector('[data-headlessui-state~="open"]') ||
    !!header.querySelector('[data-mega-menu-open="true"]'))

/**
 * Sticky header that slides away while the visitor scrolls down and comes
 * back as soon as they scroll up. It always shows near the top of the page,
 * while it has keyboard focus or an open popover, and on SHOW_HEADER_EVENT.
 */
export default function AutoHideHeader({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let lastY = window.scrollY
    let ticking = false

    const update = () => {
      ticking = false
      const y = Math.max(window.scrollY, 0)
      const height = ref.current?.offsetHeight ?? 0
      if (y <= height || mustStay(ref.current)) {
        setHidden(false)
      } else if (y > lastY + DELTA) {
        setHidden(true)
      } else if (y < lastY - DELTA) {
        setHidden(false)
      } else {
        return // small movement: keep lastY so slow scrolls still add up
      }
      lastY = y
    }

    const onScroll = () => {
      if (!ticking) {
        ticking = true
        window.requestAnimationFrame(update)
      }
    }
    const show = () => setHidden(false)

    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener(SHOW_HEADER_EVENT, show)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener(SHOW_HEADER_EVENT, show)
    }
  }, [])

  return (
    <div
      ref={ref}
      data-hidden={hidden}
      onFocusCapture={(e) => {
        if (isKeyboardFocus(e.target)) setHidden(false)
      }}
      className={`sticky top-0 inset-x-0 z-50 group transition-transform duration-300 ease-out motion-reduce:transition-none ${
        // No transform at all while shown: any transform would make the
        // fixed mobile menu and search drawer position against the header.
        hidden ? "-translate-y-full" : ""
      }`}
    >
      {children}
    </div>
  )
}
