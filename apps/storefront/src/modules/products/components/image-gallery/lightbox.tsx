"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import Image from "next/image"

type LightboxImage = {
  id: string
  url: string
}

type LightboxProps = {
  isOpen: boolean
  onClose: () => void
  images: LightboxImage[]
  activeIndex: number
  onSelectIndex: (index: number) => void
  title?: string
}

export default function Lightbox({
  isOpen,
  onClose,
  images,
  activeIndex,
  onSelectIndex,
  title = "Product",
}: LightboxProps) {
  const [mounted, setMounted] = useState(false)
  const [isZoomed, setIsZoomed] = useState(false)
  const [transformOrigin, setTransformOrigin] = useState("50% 50%")
  const imageContainerRef = useRef<HTMLDivElement>(null)
  const touchStartXRef = useRef<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const count = images.length
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0
  const activeImage = images[safeIndex]

  const handlePrev = useCallback(() => {
    if (count <= 1) return
    setIsZoomed(false)
    onSelectIndex((safeIndex - 1 + count) % count)
  }, [count, safeIndex, onSelectIndex])

  const handleNext = useCallback(() => {
    if (count <= 1) return
    setIsZoomed(false)
    onSelectIndex((safeIndex + 1) % count)
  }, [count, safeIndex, onSelectIndex])

  // Reset zoom on active index change
  useEffect(() => {
    setIsZoomed(false)
    setTransformOrigin("50% 50%")
  }, [safeIndex])

  // Keyboard navigation & body scroll lock
  useEffect(() => {
    if (!isOpen) return

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onClose()
      } else if (e.key === "ArrowLeft") {
        e.preventDefault()
        handlePrev()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        handleNext()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = originalOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onClose, handlePrev, handleNext])

  // Mouse pan inside zoom mode
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed || !imageContainerRef.current) return
    const rect = imageContainerRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
    setTransformOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`)
  }

  const toggleZoom = () => {
    setIsZoomed((prev) => !prev)
  }

  // Touch swipe support in lightbox
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return
    const touchEndX = e.changedTouches[0]?.clientX ?? touchStartXRef.current
    const diff = touchEndX - touchStartXRef.current
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        handlePrev()
      } else {
        handleNext()
      }
    }
    touchStartXRef.current = null
  }

  if (!mounted || !isOpen || !activeImage) {
    return null
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} image enlarged view`}
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-ink/95 text-paper backdrop-blur-md select-none transition-opacity duration-200"
      onClick={(e) => {
        // Close if clicking outer backdrop
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {/* Top Header Bar */}
      <header className="flex items-center justify-between px-4 py-3 md:px-8 md:py-4 border-b border-paper/10 shrink-0 z-20">
        <div className="flex items-center gap-3">
          <span className="font-display uppercase tracking-widest text-sm md:text-base text-paper">
            {title}
          </span>
          <span className="font-mono text-xs tracking-wider text-paper/60 border-l border-paper/20 pl-3">
            {safeIndex + 1} / {count}
          </span>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          {/* Zoom Toggle */}
          <button
            type="button"
            onClick={toggleZoom}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono tracking-wider text-paper/90 hover:text-paper bg-paper/10 hover:bg-paper/20 border border-paper/20 transition-colors"
            aria-label={isZoomed ? "Reset zoom" : "Zoom 2x"}
          >
            {isZoomed ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
                <span>Reset Zoom</span>
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
                <span>2x Detail</span>
              </>
            )}
          </button>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono tracking-wider text-paper bg-paper/10 hover:bg-paper hover:text-ink border border-paper/20 transition-colors"
            aria-label="Close enlarged view"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            <span className="hidden sm:inline">Close</span>
            <span className="hidden md:inline text-paper/50">(Esc)</span>
          </button>
        </div>
      </header>

      {/* Main Viewport Stage */}
      <main
        className="flex-1 relative flex items-center justify-center p-3 md:p-6 overflow-hidden select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Navigation Arrow - Left */}
        {count > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 md:w-12 md:h-12 bg-ink/70 hover:bg-paper hover:text-ink text-paper border border-paper/20 flex items-center justify-center transition-all shadow-md"
            aria-label="Previous image"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="w-5 h-5"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}

        {/* Central Image Container */}
        <div
          ref={imageContainerRef}
          onMouseMove={handleMouseMove}
          onClick={toggleZoom}
          className={`relative max-h-[75vh] max-w-[85vw] aspect-square w-full h-full overflow-hidden flex items-center justify-center ${
            isZoomed ? "cursor-zoom-out" : "cursor-zoom-in"
          }`}
          title={isZoomed ? "Click to reset zoom" : "Click to zoom 2x"}
        >
          <div
            className="relative w-full h-full transition-transform duration-150 ease-out"
            style={{
              transform: isZoomed ? "scale(2)" : "scale(1)",
              transformOrigin: transformOrigin,
            }}
          >
            <Image
              src={activeImage.url}
              alt={`${title}, photo ${safeIndex + 1}`}
              fill
              priority
              sizes="90vw"
              className="object-contain"
            />
          </div>
        </div>

        {/* Navigation Arrow - Right */}
        {count > 1 && (
          <button
            type="button"
            onClick={handleNext}
            className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 md:w-12 md:h-12 bg-ink/70 hover:bg-paper hover:text-ink text-paper border border-paper/20 flex items-center justify-center transition-all shadow-md"
            aria-label="Next image"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="w-5 h-5"
              aria-hidden="true"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        )}
      </main>

      {/* Bottom Thumbnail Strip */}
      {count > 1 && (
        <footer className="flex items-center justify-center gap-2 px-4 py-3 border-t border-paper/10 shrink-0 overflow-x-auto no-scrollbar z-20">
          {images.map((image, index) => {
            const isSelected = index === safeIndex
            return (
              <button
                key={image.id}
                type="button"
                onClick={() => {
                  setIsZoomed(false)
                  onSelectIndex(index)
                }}
                className={`relative w-12 h-12 md:w-14 md:h-14 aspect-square shrink-0 overflow-hidden bg-ink transition-all ${
                  isSelected
                    ? "ring-2 ring-paper border border-paper opacity-100 scale-105"
                    : "opacity-40 hover:opacity-80 border border-paper/20"
                }`}
                aria-label={`Go to photo ${index + 1}`}
              >
                <Image
                  src={image.url}
                  alt={`Thumbnail ${index + 1}`}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </button>
            )
          })}
        </footer>
      )}
    </div>,
    document.body
  )
}
