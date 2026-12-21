"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import { getEditorialGalleryImages } from "@lib/editorial-images"
import { getPackshotBackground, isCutoutImage } from "@lib/util/packshot"
import { useSelectedVariant } from "@modules/products/context/selected-variant"

type ImageGalleryProps = {
  product: Pick<HttpTypes.StoreProduct, "handle" | "images" | "variants" | "metadata">
  title?: string
}

const mobileMedia = "(max-width: 767px)"
const mobileCamellia = "/images/guirui/white-camellia-mobile.avif"
const mobileTin = "/images/products/guirui-tin-and-refill-gallery.webp"

const ritualPhotoLabels = new Map([
  ["ritual-preparation-set-hero-cutout.webp", "Ritual Preparation Set in front of a kraft gift box"],
  ["ritual-chawan-photo.webp", "Matcha bowl (chawan)"],
  ["ritual-whisk-upright-cutout.webp", "Upright bamboo whisk (chasen)"],
  ["ritual-whisk-stand-photo.webp", "Ceramic whisk stand"],
  ["ritual-spoon-photo.webp", "Bamboo spoon (chashaku)"],
  ["ritual-gilded-iron-glaze-detail.webp", "Gilded iron glaze texture"],
  ["ritual-ceramic-rim-detail.webp", "Gilded iron glaze at the ceramic rim"],
])

const ImageGallery = ({ product, title = "Product" }: ImageGalleryProps) => {
  const { variantId } = useSelectedVariant()
  const isRitualSet = product.handle === "ritual-preparation-set"
  const images = getEditorialGalleryImages(product, variantId)
  const [activeIndex, setActiveIndex] = useState(0)
  const touchStartXRef = useRef<number | null>(null)

  useEffect(() => {
    setActiveIndex(0)
  }, [variantId])

  const count = images.length
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0
  const activeImage = images[safeIndex]
  const packshotBackground = getPackshotBackground(product)
  const isCutout = isCutoutImage(activeImage?.url)
  const isComposite = !!packshotBackground && isCutout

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
  }, [handlePrev, handleNext])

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
      <div className={clx(
        "relative aspect-[5/4] small:aspect-square w-full overflow-hidden flex items-center justify-center",
        !isRitualSet && "bg-paper-deep"
      )}>
        <span className="text-storefront-small text-ink-muted">
          No imagery available
        </span>
      </div>
    )
  }

  const activeFile = activeImage.url.split("/").at(-1) ?? ""
  const hasCamellia = packshotBackground === "/images/guirui/white-camellia.webp"
  const hasTin = activeImage.url.split("?")[0] === "/images/products/guirui-tin-and-refill-cutout.webp"
  const imageAlt = ritualPhotoLabels.get(activeFile)
    ?? (count > 1 ? `${title}, frame ${safeIndex + 1} of ${count}` : title)
  const formattedIndex = `${safeIndex + 1} / ${count}`
  const arrowStyle = isRitualSet
    ? "absolute bottom-2 z-20 hidden size-9 items-center justify-center text-ink-soft hover:bg-paper-deep hover:text-ink focus-visible:outline focus-visible:outline-2 small:flex"
    : "absolute top-1/2 z-20 flex size-8 -translate-y-1/2 items-center justify-center border border-mist-strong bg-paper-light/85 text-ink backdrop-blur-sm transition-all hover:border-ink hover:bg-ink hover:text-paper-light small:size-9 small:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"

  return (
    <div className={clx(
      "w-full",
      isRitualSet
        ? "grid grid-cols-1 small:grid-cols-[3.25rem_minmax(0,1fr)] small:gap-x-5"
        : "flex flex-col gap-2.5 small:gap-3"
    )}>
      {/* Primary editorial packshot / frame */}
      <div
        className={clx(
          "group relative w-full select-none",
          isRitualSet && "mx-auto max-w-lg small:col-start-2 small:row-start-1 small:max-w-none",
          isRitualSet && count > 1 && "small:pb-11"
        )}
      >
        <div
          className={clx(
            "relative w-full",
            !isRitualSet && !isComposite && "bg-paper-deep",
            isComposite
              ? "pb-[16%]"
              : isRitualSet
                ? "aspect-square overflow-hidden"
                : "aspect-[5/4] xsmall:aspect-square max-h-[380px] xsmall:max-h-[460px] small:max-h-none small:aspect-square overflow-hidden"
          )}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {isComposite && !!activeImage.url ? (
            <div className="relative aspect-[3/2] w-full">
              {hasCamellia && safeIndex === 0 && (
                <link rel="preload" as="image" type="image/avif" media={mobileMedia} href={mobileCamellia} fetchPriority="high" />
              )}
              <picture>
                {hasCamellia && (
                  <source media={mobileMedia} type="image/avif" srcSet={mobileCamellia} />
                )}
                <Image
                  src={packshotBackground}
                  loading={safeIndex === 0 ? "eager" : "lazy"}
                  fetchPriority={safeIndex === 0 ? "high" : undefined}
                  className="packshot-backdrop object-cover object-center"
                  alt=""
                  fill
                  sizes="(max-width: 1024px) 100vw, 55vw"
                />
              </picture>
              <div
                className="absolute -bottom-[18%] left-1/2 h-[63%] -translate-x-1/2"
                style={{ aspectRatio: "1200 / 1060" }}
              >
                <picture>
                  {hasTin && (
                    <source media={mobileMedia} type="image/webp" srcSet={mobileTin} />
                  )}
                  <Image
                    key={activeImage.id}
                    src={activeImage.url}
                    loading={safeIndex === 0 ? "eager" : "lazy"}
                    fetchPriority={safeIndex === 0 ? "high" : undefined}
                    className="object-contain object-bottom"
                    alt={imageAlt}
                    fill
                    sizes="(max-width: 1024px) 54vw, 36vw"
                  />
                </picture>
              </div>
            </div>
          ) : (
            !!activeImage.url && (
              <Image
                key={activeImage.id}
                src={activeImage.url}
                priority={safeIndex === 0}
                fetchPriority={safeIndex === 0 ? "high" : undefined}
                className={clx(
                  "absolute inset-0 object-center motion-safe:transition-opacity motion-safe:duration-150",
                  isCutout ? clx("object-contain", !isRitualSet && "p-[12%]") : "object-cover"
                )}
                alt={imageAlt}
                fill
                sizes={isRitualSet
                  ? "(max-width: 541px) calc(100vw - 30px), (max-width: 1023px) 512px, (max-width: 1499px) 55vw, 808px"
                  : "(max-width: 1024px) 100vw, 55vw"}
              />
            )
          )}
        </div>

        {count > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            className={clx(arrowStyle, isRitualSet ? "right-11" : "left-2.5")}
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
            className={clx(arrowStyle, isRitualSet ? "right-2" : "right-2.5")}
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
          <div
            className={clx(
              "pointer-events-none select-none text-xs tabular-nums text-ink-soft",
              isRitualSet
                ? "sr-only small:not-sr-only small:absolute small:bottom-[18px] small:right-24"
                : "absolute bottom-2.5 right-2.5 z-20 border border-mist bg-paper-light/90 px-2 py-0.5 backdrop-blur-sm"
            )}
            aria-live={isRitualSet ? "polite" : undefined}
          >
            {formattedIndex}
          </div>
        )}
      </div>

      {/* Contact-sheet filmstrip thumbnails */}
      {count > 1 && (
        <div className={clx(
          "py-0.5",
          isRitualSet
            ? "flex justify-center small:col-start-1 small:row-start-1 small:flex-col small:justify-start small:gap-2"
            : "flex flex-row gap-2 small:grid small:grid-cols-6 small:gap-2.5 overflow-x-auto no-scrollbar"
        )}>
          {images.map((image, index) => {
            const isSelected = index === safeIndex
            const photoLabel = ritualPhotoLabels.get(image.url.split("/").at(-1) ?? "")
            return (
              <button
                key={image.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={photoLabel ? `View ${photoLabel}` : `View frame ${index + 1} of ${count}`}
                aria-current={isSelected ? "true" : undefined}
                className={clx(
                  "group/thumb shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-ink",
                  isRitualSet
                    ? "flex h-9 w-7 items-center justify-center small:size-auto small:w-full"
                    : "flex w-12 flex-col gap-1 text-left small:w-full"
                )}
              >
                {isRitualSet && (
                  <span
                    aria-hidden="true"
                    className={clx("size-1.5 rounded-full small:hidden", isSelected ? "bg-ink" : "bg-mist")}
                  />
                )}
                <span
                  className={clx(
                    "relative aspect-square w-full overflow-hidden border transition-all duration-150",
                    isRitualSet ? "hidden small:block" : "block",
                    !isRitualSet && !isCutoutImage(image.url) && "bg-paper-light",
                    isRitualSet
                      ? isSelected ? "border-ink" : "border-transparent group-hover/thumb:border-mist-strong"
                      : isSelected
                        ? "border-ink opacity-100"
                        : "border-mist opacity-65 group-hover/thumb:opacity-100 group-hover/thumb:border-mist-strong"
                  )}
                >
                  {!!image.url && (
                    <Image
                      src={image.url}
                      alt=""
                      fill
                      sizes="(max-width: 1024px) 48px, 120px"
                      className={clx(
                        "object-center",
                        isRitualSet
                          ? "object-contain"
                          : isCutoutImage(image.url) ? "object-contain p-[12%]" : "object-cover"
                      )}
                    />
                  )}
                </span>
                <span
                  className={clx(
                    "hidden text-xs tabular-nums",
                    !isRitualSet && "small:block",
                    isSelected ? "text-ink" : "text-ink-muted"
                  )}
                >
                  {index + 1}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ImageGallery
