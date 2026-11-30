"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { isCutoutImage } from "@lib/util/packshot"
import { clx } from "@modules/common/components/ui"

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
  const [isZoomed, setIsZoomed] = useState(false)
  const [transformOrigin, setTransformOrigin] = useState("50% 50%")
  const dialogRef = useRef<HTMLDialogElement>(null)
  const imageContainerRef = useRef<HTMLDivElement>(null)
  const touchStartXRef = useRef<number | null>(null)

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

  useEffect(() => {
    setIsZoomed(false)
    setTransformOrigin("50% 50%")
  }, [safeIndex])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault()
        handlePrev()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        handleNext()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, handlePrev, handleNext])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed || !imageContainerRef.current) return
    const rect = imageContainerRef.current.getBoundingClientRect()
    const x = Math.max(
      0,
      Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
    )
    const y = Math.max(
      0,
      Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)
    )
    setTransformOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`)
  }

  const toggleZoom = () => {
    setIsZoomed((prev) => !prev)
  }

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

  if (!activeImage) {
    return null
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={`${title} enlarged gallery`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose()
      }}
      {...({ closedby: "any" } as Record<string, string>)}
      className="inverse-surface fixed inset-0 m-0 h-dvh w-dvw max-h-none max-w-none bg-footer/95 text-paper-light backdrop-blur-md p-0 select-none backdrop:bg-transparent open:flex open:flex-col open:justify-between"
    >
      {isOpen && (
        <>
          <header className="flex items-center justify-between px-4 py-3 small:px-8 small:py-4 border-b border-paper-light/10 shrink-0 z-20">
            <div className="flex items-baseline gap-3 min-w-0">
              <span className="font-serif font-normal text-base small:text-lg text-paper-light truncate">
                {title}
              </span>
              {count > 1 && (
                <span className="text-xs tabular-nums text-paper-light/60 border-l border-paper-light/20 pl-3 shrink-0">
                  {safeIndex + 1} / {count}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 small:gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleZoom}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium uppercase tracking-label text-paper-light/90 hover:text-paper-light bg-paper-light/10 hover:bg-paper-light/20 border border-paper-light/20 transition-colors"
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
                    <span>Reset zoom</span>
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
                    <span>2x detail</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium uppercase tracking-label text-paper-light bg-paper-light/10 hover:bg-paper-light hover:text-ink border border-paper-light/20 transition-colors"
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
                <span>Close</span>
              </button>
            </div>
          </header>

          <div
            className="flex-1 relative flex items-center justify-center p-3 small:p-6 overflow-hidden select-none"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {count > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                className="absolute left-2 small:left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 small:w-11 small:h-11 bg-footer/75 hover:bg-paper-light hover:text-ink text-paper-light border border-paper-light/20 flex items-center justify-center transition-colors"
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

            <div
              ref={imageContainerRef}
              onMouseMove={handleMouseMove}
              onClick={toggleZoom}
              className={clx(
                "relative max-h-[75dvh] max-w-[85vw] aspect-square w-full h-full overflow-hidden flex items-center justify-center",
                isCutoutImage(activeImage.url) && "bg-paper-deep",
                isZoomed ? "cursor-zoom-out" : "cursor-zoom-in"
              )}
            >
              <div
                className="relative w-full h-full transition-transform duration-150 ease-out"
                style={{
                  transform: isZoomed ? "scale(2)" : "scale(1)",
                  transformOrigin,
                }}
              >
                <Image
                  src={activeImage.url}
                  alt={`${title}, frame ${safeIndex + 1}`}
                  fill
                  sizes="90vw"
                  className="object-contain"
                />
              </div>
            </div>

            {count > 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="absolute right-2 small:right-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 small:w-11 small:h-11 bg-footer/75 hover:bg-paper-light hover:text-ink text-paper-light border border-paper-light/20 flex items-center justify-center transition-colors"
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
          </div>

          {count > 1 && (
            <footer className="flex items-center justify-center gap-2 px-4 py-3 border-t border-paper-light/10 shrink-0 overflow-x-auto no-scrollbar z-20">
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
                    className={clx(
                      "relative w-12 h-12 small:w-14 small:h-14 aspect-square shrink-0 overflow-hidden transition-all",
                      isCutoutImage(image.url) ? "bg-paper-deep" : "bg-ink",
                      isSelected
                        ? "ring-1 ring-paper-light border border-paper-light opacity-100"
                        : "opacity-40 hover:opacity-80 border border-paper-light/20"
                    )}
                    aria-label={`Go to frame ${index + 1}`}
                  >
                    <Image
                      src={image.url}
                      alt={`Thumbnail ${index + 1}`}
                      fill
                      sizes="56px"
                      className={isCutoutImage(image.url) ? "object-contain p-[12%]" : "object-cover"}
                    />
                  </button>
                )
              })}
            </footer>
          )}
        </>
      )}
    </dialog>
  )
}
