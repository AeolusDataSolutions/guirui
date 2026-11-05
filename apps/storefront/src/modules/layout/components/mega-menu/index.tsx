"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { megaMenuItems } from "@lib/mega-menu-data"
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
          className="absolute top-full left-0 right-0 w-full bg-paper border-b-rule border-ink shadow-2xl z-50 animate-fade-in-top transition-all duration-150"
        >
          <div className="content-container py-7">
            <div className="grid grid-cols-12 gap-6 items-start">
              {/* Left Column: Borderless Editorial Photography Card (Le Labo Papyrus 20 Style) */}
              <div className="col-span-3 pr-4 border-r border-ink/10">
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
                      sizes="300px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    {/* Dark gradient + Integrated Title Overlay matching Le Labo */}
                    <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-col justify-end">
                      <span className="font-display text-sm md:text-base uppercase tracking-widest text-paper font-semibold leading-tight drop-shadow-sm group-hover:text-matcha-pale transition-colors">
                        {activeItem.featuredCard.title}
                      </span>
                      {activeItem.featuredCard.subtitle && (
                        <span className="font-mono text-[10px] text-paper/80 tracking-wider mt-0.5 line-clamp-1">
                          {activeItem.featuredCard.subtitle}
                        </span>
                      )}
                    </div>
                  </div>
                </LocalizedClientLink>
              </div>

              {/* Right Columns: Structured Categorized Links with Vertical Hairlines */}
              <div
                className={`col-span-9 grid gap-6 ${
                  activeItem.columns.length === 4
                    ? "grid-cols-4"
                    : activeItem.columns.length === 3
                    ? "grid-cols-3"
                    : "grid-cols-2"
                }`}
              >
                {activeItem.columns.map((col, idx) => (
                  <div
                    key={col.title}
                    className={`flex flex-col ${
                      idx < activeItem.columns.length - 1
                        ? "border-r border-ink/10 pr-5"
                        : ""
                    }`}
                  >
                    {/* Section Header: Sentence-case & Muted (Le Labo Style) */}
                    <h5 className="font-sans text-xs text-ink-muted capitalize font-normal tracking-wide mb-3">
                      {col.title}
                    </h5>

                    {/* Links List */}
                    <ul className="flex flex-col gap-2.5">
                      {col.links.map((link) => (
                        <li key={link.href + link.label}>
                          <LocalizedClientLink
                            href={link.href}
                            onClick={handleClose}
                            className="group/link block focus:outline-none"
                          >
                            <span className="font-sans text-xs uppercase font-medium tracking-wider text-ink group-hover/link:text-matcha-dark transition-colors block">
                              {link.label}
                            </span>
                            {link.description && (
                              <p className="font-sans text-[11px] text-ink-soft leading-tight mt-0.5 lowercase first-letter:uppercase">
                                {link.description}
                              </p>
                            )}
                          </LocalizedClientLink>
                        </li>
                      ))}
                    </ul>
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
