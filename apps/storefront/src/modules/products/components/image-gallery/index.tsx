"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import { getEditorialGalleryImages } from "@lib/editorial-images"
import { useSelectedVariant } from "@modules/products/context/selected-variant"
import Lightbox from "./lightbox"

type ImageGalleryProps = {
  product: Pick<HttpTypes.StoreProduct, "handle" | "images" | "variants">
  title?: string
}

const ImageGallery = ({ product, title = "Product" }: ImageGalleryProps) => {
  const { variantId } = useSelectedVariant()
  const images = getEditorialGalleryImages(product, variantId)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isEnlarged, setIsEnlarged] = useState(false)
  const touchStartXRef = useRef<number | null>(null)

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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEnlarged) return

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
      <div className="relative aspect-[5/4] small:aspect-square w-full overflow-hidden bg-paper-light border border-mist flex items-center justify-center">
        <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
          No imagery available
        </span>
      </div>
    )
  }

  const formattedIndex = `${String(safeIndex + 1).padStart(2, "0")} / ${String(
    count
  ).padStart(2, "0")}`

  return (
    <>
      <div className="flex flex-col gap-2.5 small:gap-3 w-full">
        {/* Primary editorial packshot / frame */}
        <div
          className="relative aspect-[5/4] xsmall:aspect-square max-h-[380px] xsmall:max-h-[460px] small:max-h-none small:aspect-square w-full overflow-hidden bg-paper-light border border-mist group select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {!!activeImage.url && (
            <Image
              key={activeImage.id}
              src={activeImage.url}
              priority={safeIndex === 0}
              className="absolute inset-0 object-cover object-center transition-opacity duration-200"
              alt={`${title}, frame ${safeIndex + 1} of ${count}`}
              fill
              sizes="(max-width: 1024px) 100vw, 55vw"
            />
          )}

          {/* Single accessible zoom trigger covering the photo + corner badge */}
          <button
            type="button"
            onClick={() => setIsEnlarged(true)}
            aria-label={`Enlarge image ${safeIndex + 1} of ${count}`}
            className="absolute inset-0 z-10 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink"
          >
            <span className="absolute top-2.5 right-2.5 bg-paper-light/90 backdrop-blur-sm group-hover:border-ink text-ink border border-mist-strong px-2.5 py-1 text-[10px] font-mono tracking-[0.14em] uppercase flex items-center gap-1.5 transition-colors">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3 h-3"
                aria-hidden="true"
              >
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
              <span className="hidden xsmall:inline">Zoom</span>
            </span>
          </button>

          {count > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 small:w-9 small:h-9 bg-paper-light/85 backdrop-blur-sm text-ink border border-mist-strong hover:border-ink hover:bg-ink hover:text-paper-light transition-all flex items-center justify-center small:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="Previous image"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}

          {count > 1 && (
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 small:w-9 small:h-9 bg-paper-light/85 backdrop-blur-sm text-ink border border-mist-strong hover:border-ink hover:bg-ink hover:text-paper-light transition-all flex items-center justify-center small:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="Next image"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}

          {/* Subtle film frame counter */}
          {count > 1 && (
            <div className="absolute bottom-2.5 right-2.5 z-20 bg-paper-light/90 backdrop-blur-sm text-ink-soft border border-mist px-2 py-0.5 text-[10px] font-mono tracking-[0.16em] tabular-nums select-none pointer-events-none">
              {formattedIndex}
            </div>
          )}
        </div>

        {/* Contact-sheet filmstrip thumbnails */}
        {count > 1 && (
          <div className="flex flex-row gap-2 small:grid small:grid-cols-6 small:gap-2.5 overflow-x-auto no-scrollbar py-0.5">
            {images.map((image, index) => {
              const isSelected = index === safeIndex
              return (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`View frame ${index + 1} of ${count}`}
                  aria-current={isSelected ? "true" : undefined}
                  className={clx(
                    "group/thumb flex flex-col gap-1 shrink-0 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-ink",
                    "w-12 small:w-full"
                  )}
                >
                  <span
                    className={clx(
                      "relative block aspect-square w-full overflow-hidden bg-paper-light border transition-all duration-150",
                      isSelected
                        ? "border-ink opacity-100"
                        : "border-mist opacity-65 group-hover/thumb:opacity-100 group-hover/thumb:border-mist-strong"
                    )}
                  >
                    {!!image.url && (
                      <Image
                        src={image.url}
                        alt={`${title} frame ${index + 1}`}
                        fill
                        sizes="(max-width: 1024px) 48px, 120px"
                        className="object-cover object-center"
                      />
                    )}
                  </span>
                  <span
                    className={clx(
                      "hidden small:block font-mono text-[10px] tracking-[0.14em] tabular-nums transition-colors",
                      isSelected ? "text-ink" : "text-ink-muted"
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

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
