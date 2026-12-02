"use client"

import { BarsThree, XMark } from "@medusajs/icons"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"

type MobileMenuLink = { href: string; label: string }

export default function MobileMenu({ links }: { links: MobileMenuLink[] }) {
  const t = useTranslations("Layout")
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return

      if (panelRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus()
      }
      setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  return (
    <div className="small:hidden">
      <button
        ref={triggerRef}
        type="button"
        className="nav-icon"
        aria-label={t("primaryNavigation")}
        aria-expanded={open}
        aria-controls="mobile-menu-panel"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <XMark className="size-5" aria-hidden="true" />
        ) : (
          <BarsThree className="size-5" aria-hidden="true" />
        )}
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 top-16 z-40 bg-ink/35"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <ul
            ref={panelRef}
            id="mobile-menu-panel"
            className="absolute inset-x-0 top-full z-50 border-b border-mist bg-paper px-[15px] py-2"
          >
            {links.map(({ href, label }) => (
              <li key={href} className="border-b border-mist last:border-b-0">
                <LocalizedClientLink
                  href={href}
                  className="flex min-h-11 items-center text-sm"
                  onClick={() => setOpen(false)}
                >
                  {label}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
