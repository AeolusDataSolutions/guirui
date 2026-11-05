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
    // Small 60ms delay prevents accidental popups when quickly sweeping cursor across
    enterTimeoutRef.current = setTimeout(() => {
      setActiveId(id)
    }, 60)
  }

  const handleMouseLeaveItem = () => {
    clearTimers()
    // 180ms grace delay gives ample time for diagonal cursor travel into dropdown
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
                className={`py-5 transition-colors tracking-label ${
                  isActive
                    ? "text-ink font-semibold"
                    : "text-ink hover:text-matcha-dark"
                }`}
                aria-expanded={isActive}
                aria-haspopup="true"
              >
                {item.label}
              </LocalizedClientLink>

              {/* Active Underline Indicator matching Le Labo */}
              {isActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-ink z-10" />
              )}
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
          <div className="content-container py-8">
            <div className="grid grid-cols-12 gap-8 items-start">
              {/* Left Column: Featured Photography Card */}
              <div className="col-span-4 pr-4 border-r border-ink/15">
                <LocalizedClientLink
                  href={activeItem.featuredCard.href}
                  onClick={handleClose}
                  className="group block"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-paper-deep border-rule border-ink">
                    <Image
                      src={activeItem.featuredCard.image}
                      alt={activeItem.featuredCard.title}
                      fill
                      sizes="340px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {activeItem.featuredCard.badge && (
                      <span className="absolute top-2.5 left-2.5 z-10 font-mono text-[9px] uppercase tracking-widest bg-ink text-paper px-2 py-0.5">
                        {activeItem.featuredCard.badge}
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    <h4 className="font-display text-lg uppercase tracking-wider text-ink group-hover:text-matcha-dark transition-colors">
                      {activeItem.featuredCard.title}
                    </h4>
                    <p className="font-mono text-xs text-ink-muted leading-relaxed mt-1">
                      {activeItem.featuredCard.subtitle}
                    </p>
                    <span className="inline-block mt-2 font-mono text-[11px] uppercase tracking-widest text-ink group-hover:text-matcha-dark underline underline-offset-4 decoration-ink/40">
                      Explore →
                    </span>
                  </div>
                </LocalizedClientLink>
              </div>

              {/* Right Columns: Categorized Thematic Links */}
              <div
                className={`col-span-8 grid gap-8 ${
                  activeItem.columns.length === 3
                    ? "grid-cols-3"
                    : "grid-cols-2"
                }`}
              >
                {activeItem.columns.map((col) => (
                  <div key={col.title} className="flex flex-col">
                    <h5 className="font-mono text-[11px] uppercase tracking-widest text-ink-muted border-b border-ink/20 pb-2 mb-3.5">
                      {col.title}
                    </h5>
                    <ul className="flex flex-col gap-3">
                      {col.links.map((link) => (
                        <li key={link.href + link.label}>
                          <LocalizedClientLink
                            href={link.href}
                            onClick={handleClose}
                            className="group/link block"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-sans text-xs uppercase font-medium tracking-wider text-ink group-hover/link:text-matcha-dark transition-colors">
                                {link.label}
                              </span>
                              {link.badge && (
                                <span className="font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.2 bg-paper-deep text-ink border border-ink/20">
                                  {link.badge}
                                </span>
                              )}
                            </div>
                            {link.description && (
                              <p className="font-mono text-[11px] text-ink-soft leading-tight mt-0.5">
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
