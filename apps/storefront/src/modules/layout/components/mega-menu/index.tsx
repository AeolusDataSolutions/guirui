"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { megaMenuItems } from "@lib/mega-menu-data"
import { isExternalHref } from "@lib/wholesale-url"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function MegaMenu() {
  const [activeId, setActiveId] = useState<string | null>(null)
  const enterTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const leaveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const activeItem = megaMenuItems.find((item) => item.id === activeId) ?? null

  const clearTimers = useCallback(() => {
    if (enterTimeoutRef.current) {
      clearTimeout(enterTimeoutRef.current)
      enterTimeoutRef.current = null
    }
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current)
      leaveTimeoutRef.current = null
    }
  }, [])

  const handleClose = useCallback(() => {
    clearTimers()
    setActiveId(null)
  }, [clearTimers])

  const handleMouseEnterItem = (id: string) => {
    clearTimers()
    enterTimeoutRef.current = setTimeout(() => {
      setActiveId(id)
    }, 60)
  }

  const handleMouseLeaveItem = () => {
    clearTimers()
    leaveTimeoutRef.current = setTimeout(() => {
      setActiveId(null)
    }, 180)
  }

  const handleMouseEnterPanel = () => {
    clearTimers()
  }

  const handleMouseLeavePanel = () => {
    clearTimers()
    leaveTimeoutRef.current = setTimeout(() => {
      setActiveId(null)
    }, 180)
  }

  // Keyboard navigation: Escape key closes menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleClose])

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        handleClose()
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [handleClose])

  return (
    <div
      ref={containerRef}
      className="hidden small:flex items-center h-full"
      data-mega-menu-open={activeId !== null ? "true" : undefined}
    >
      {/* Primary Navigation Item List */}
      <ul className="flex items-center gap-x-6 lg:gap-x-8 h-full">
        {megaMenuItems.map((item) => {
          const isActive = activeId === item.id
          return (
            <li
              key={item.id}
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnterItem(item.id)}
              onMouseLeave={handleMouseLeaveItem}
              onFocus={() => setActiveId(item.id)}
            >
              <LocalizedClientLink
                href={item.href}
                className={`relative py-5 tracking-label transition-colors focus:outline-none focus-visible:outline-none ${
                  isActive
                    ? "text-ink font-semibold"
                    : "text-ink hover:text-matcha-dark"
                }`}
                aria-expanded={isActive}
                aria-haspopup="true"
              >
                {item.label}

                {/* Tight Active Underline Indicator matching Le Labo */}
                {isActive && (
                  <span className="absolute bottom-2.5 inset-x-0 h-[2px] bg-ink pointer-events-none" />
                )}
              </LocalizedClientLink>
            </li>
          )
        })}
      </ul>

      {/* Full-Width Mega Dropdown Panel */}
      {activeItem && (
        <div
          role="region"
          aria-label={`${activeItem.label} sub-navigation`}
          onMouseEnter={handleMouseEnterPanel}
          onMouseLeave={handleMouseLeavePanel}
          className="absolute top-full left-0 right-0 w-full bg-paper border-b border-ink/15 shadow-2xl z-50 animate-fade-in-top transition-all duration-150"
        >
          <div className="content-container py-8">
            <div className="flex items-start">
              {/* Left Column: Borderless Photo Card with bottom title overlay (Le Labo Papyrus 20 / Violette 30 style) */}
              <div className="w-[220px] shrink-0 mr-12">
                <LocalizedClientLink
                  href={activeItem.featuredCard.href}
                  onClick={handleClose}
                  className="group block relative w-full overflow-hidden bg-paper-deep focus:outline-none"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    <Image
                      src={activeItem.featuredCard.image}
                      alt={activeItem.featuredCard.title}
                      fill
                      sizes="220px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    {/* Subtle dark gradient + Bold uppercase single-line title overlay at bottom */}
                    <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-end">
                      <span className="font-sans text-[11px] md:text-xs uppercase tracking-widest text-paper font-bold leading-none drop-shadow-sm group-hover:text-matcha-pale transition-colors">
                        {activeItem.featuredCard.title}
                      </span>
                    </div>
                  </div>
                </LocalizedClientLink>
              </div>

              {/* Right Sections: Parallel Sub-columns with Vertical Hairlines */}
              <div className="flex-1 flex items-start">
                {activeItem.sections.map((section, secIdx) => (
                  <div
                    key={section.title}
                    className={`flex-1 flex flex-col ${
                      secIdx < activeItem.sections.length - 1
                        ? "border-r border-ink/10 pr-12 mr-12"
                        : ""
                    }`}
                  >
                    {/* Section Header: Sentence-case & Muted (Le Labo Style) */}
                    <h5 className="font-sans text-xs text-ink-muted capitalize font-normal tracking-wide mb-3.5">
                      {section.title}
                    </h5>

                    {/* Sub-columns container */}
                    <div className="flex gap-x-10 lg:gap-x-14">
                      {section.subColumns.map((colLinks, colIdx) => (
                        <ul key={colIdx} className="flex-1 flex flex-col gap-y-2">
                          {colLinks.map((link) => {
                            const linkClassName =
                              "group/link block py-0.5 focus:outline-none"
                            const linkLabel = (
                              <span className="font-sans text-[12px] uppercase font-bold tracking-wider text-ink group-hover/link:text-ink-muted transition-colors block leading-tight">
                                {link.label}
                              </span>
                            )

                            return (
                              <li key={link.href + link.label}>
                                {isExternalHref(link.href) ? (
                                  <a
                                    href={link.href}
                                    onClick={handleClose}
                                    className={linkClassName}
                                  >
                                    {linkLabel}
                                  </a>
                                ) : (
                                  <LocalizedClientLink
                                    href={link.href}
                                    onClick={handleClose}
                                    className={linkClassName}
                                  >
                                    {linkLabel}
                                  </LocalizedClientLink>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
