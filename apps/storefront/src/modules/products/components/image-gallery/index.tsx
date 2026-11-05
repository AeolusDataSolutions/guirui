"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { HttpTypes } from "@medusajs/types"
import { getImagesForVariant } from "@lib/util/variant-images"
import { useSelectedVariant } from "@modules/products/context/selected-variant"
import Lightbox from "./lightbox"

type ImageGalleryProps = {
  product: Pick<HttpTypes.StoreProduct, "images" | "variants">
  title?: string
}

const ImageGallery = ({ product, title = "Product" }: ImageGalleryProps) => {
  const { variantId } = useSelectedVariant()
  const images = getImagesForVariant(product, variantId)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isEnlarged, setIsEnlarged] = useState(false)
  const touchStartXRef = useRef<number | null>(null)

  // Reset active index when variant or images set changes
  useEffect(() => {
    setActiveIndex(0)
  }, [variantId])

  const count = images.length
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0
  const activeImage = images[safeIndex]

  const handlePrev = useCallback(() => {
    if (count <= 1) return
    setActiveIndex((prev) => (prev - 1 + count) % count)
  }, [count])

  const handleNext = useCallback(() => {
    if (count <= 1) return
    setActiveIndex((prev) => (prev + 1) % count)
  }, [count])

  // Keyboard navigation when gallery is in view
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If lightbox is open, it manages its own keys
      if (isEnlarged) return

      // Don't capture keys if an input/textarea is focused
      const target = e.target as HTMLElement | null
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return
      }

      if (e.key === "ArrowLeft") {
        handlePrev()
      } else if (e.key === "ArrowRight") {
        handleNext()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isEnlarged, handlePrev, handleNext])

  // Mobile touch swipe gestures
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return
    const touchEndX = e.changedTouches[0]?.clientX ?? touchStartXRef.current
    const diff = touchEndX - touchStartXRef.current
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        handlePrev()
      } else {
        handleNext()
      }
    }
    touchStartXRef.current = null
  }

  if (count === 0 || !activeImage) {
    return (
      <div className="relative aspect-square w-full overflow-hidden bg-paper-deep border-rule border-ink flex items-center justify-center">
        <span className="font-mono text-xs uppercase tracking-widest text-ink/40">
          No imagery available
        </span>
      </div>
    )
  }

  return (
    <>
      {/* 
        Gallery Layout:
        - Desktop (small:): Vertical thumbnail strip on the left, main image on the right (Le Labo reference style)
        - Mobile: Main image on top, horizontal thumbnail strip underneath
      */}
      <div className="flex flex-col small:flex-row gap-3 small:gap-4 w-full">
        {/* Thumbnails Strip - Desktop Left Sidebar */}
        {count > 1 && (
          <div className="hidden small:flex flex-col w-18 shrink-0 gap-2.5 max-h-[580px] overflow-y-auto no-scrollbar py-0.5">
            {images.map((image, index) => {
              const isSelected = index === safeIndex
              return (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`View photo ${index + 1} of ${count}`}
                  className={`relative aspect-square w-full overflow-hidden bg-paper-deep transition-all duration-150 ${
                    isSelected
                      ? "border-rule border-ink ring-1 ring-ink opacity-100 shadow-sm"
                      : "border border-ink/20 opacity-60 hover:opacity-100 hover:border-ink/50"
                  }`}
                >
                  {!!image.url && (
                    <Image
                      src={image.url}
                      alt={`${title} thumbnail ${index + 1}`}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Main Featured Image Container */}
        <div
          className="flex-1 relative aspect-square w-full overflow-hidden bg-paper-deep border-rule border-ink group select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Active Image */}
          {!!activeImage.url && (
            <Image
              key={activeImage.id}
              src={activeImage.url}
              priority={safeIndex === 0}
              className="absolute inset-0 object-cover transition-opacity duration-200"
              alt={`${title}, image ${safeIndex + 1} of ${count}`}
              fill
              sizes="(max-width: 1024px) 100vw, 45vw"
            />
          )}

          {/* Left Click Navigation Zone (Left 30%) */}
          {count > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="absolute inset-y-0 left-0 w-[30%] z-10 cursor-w-resize focus:outline-none"
              title="Previous photo (or click left arrow)"
            />
          )}

          {/* Center Click Zone -> Enlarge (Middle 40%) */}
          <button
            type="button"
            onClick={() => setIsEnlarged(true)}
            aria-label="Enlarge image"
            className="absolute inset-y-0 left-[30%] w-[40%] z-10 cursor-zoom-in focus:outline-none"
            title="Click to enlarge"
          />

          {/* Right Click Navigation Zone (Right 30%) */}
          {count > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="absolute inset-y-0 right-0 w-[30%] z-10 cursor-e-resize focus:outline-none"
              title="Next photo (or click right arrow)"
            />
          )}

          {/* Left Arrow Button */}
          {count > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handlePrev()
              }}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 md:w-10 md:h-10 bg-paper/90 backdrop-blur-sm text-ink border border-ink/30 hover:bg-ink hover:text-paper hover:border-ink transition-all flex items-center justify-center shadow-sm opacity-85 group-hover:opacity-100"
              aria-label="Previous image"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 md:w-5 md:h-5"
                aria-hidden="true"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}

          {/* Right Arrow Button */}
          {count > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleNext()
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 md:w-10 md:h-10 bg-paper/90 backdrop-blur-sm text-ink border border-ink/30 hover:bg-ink hover:text-paper hover:border-ink transition-all flex items-center justify-center shadow-sm opacity-85 group-hover:opacity-100"
              aria-label="Next image"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 md:w-5 md:h-5"
                aria-hidden="true"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}

          {/* Top-Right: Enlarge Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setIsEnlarged(true)
            }}
            className="absolute top-2.5 right-2.5 z-20 bg-paper/90 backdrop-blur-sm hover:bg-ink hover:text-paper text-ink border border-ink/30 px-2.5 py-1 text-[11px] font-mono tracking-widest uppercase flex items-center gap-1.5 transition-colors shadow-sm"
            aria-label="Enlarge image"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
            <span className="hidden xs:inline">Enlarge</span>
          </button>

          {/* Bottom-Right: Photo Counter Badge */}
          {count > 1 && (
            <div className="absolute bottom-2.5 right-2.5 z-20 bg-paper/90 backdrop-blur-sm text-ink/80 border border-ink/20 px-2 py-0.5 text-[11px] font-mono tracking-widest select-none pointer-events-none">
              0{safeIndex + 1} / 0{count}
            </div>
          )}
        </div>

        {/* Mobile Thumbnails Row (Visible only on small screens) */}
        {count > 1 && (
          <div className="flex small:hidden flex-row gap-2 overflow-x-auto no-scrollbar py-1">
            {images.map((image, index) => {
              const isSelected = index === safeIndex
              return (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`View photo ${index + 1} of ${count}`}
                  className={`relative w-14 h-14 shrink-0 aspect-square overflow-hidden bg-paper-deep transition-all duration-150 ${
                    isSelected
                      ? "border-rule border-ink ring-1 ring-ink opacity-100"
                      : "border border-ink/20 opacity-60 hover:opacity-100"
                  }`}
                >
                  {!!image.url && (
                    <Image
                      src={image.url}
                      alt={`${title} mobile thumbnail ${index + 1}`}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      <Lightbox
        isOpen={isEnlarged}
        onClose={() => setIsEnlarged(false)}
        images={images}
        activeIndex={safeIndex}
        onSelectIndex={setActiveIndex}
        title={title}
      />
    </>
  )
}

export default ImageGallery
