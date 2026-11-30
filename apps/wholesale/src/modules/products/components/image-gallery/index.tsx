"use client"

import { ArrowLeftMini, ArrowRightMini } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { getPackshotBackground, isCutoutImage, resolveProductImage } from "@/lib/util/packshot"
import { useCallback, useEffect, useMemo, useState } from "react"

type ImageGalleryProps = {
  product: Pick<HttpTypes.StoreProduct, "title" | "thumbnail" | "images" | "metadata">
}

const ImageGallery = ({ product }: ImageGalleryProps) => {
  const t = useTranslations("Product")
  const thumbnail = product?.thumbnail
  const images = useMemo(() => product?.images || [], [product])

  const [selectedImage, setSelectedImage] = useState(
    images[0] || {
      url: thumbnail,
      id: "thumbnail",
    }
  )
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)

  const handleArrowClick = useCallback(
    (direction: "left" | "right") => {
      if (
        images.length === 0 ||
        (selectedImageIndex === 0 && direction === "left") ||
        (selectedImageIndex === images.length - 1 && direction === "right")
      ) {
        return
      }

      if (direction === "left") {
        setSelectedImageIndex((prev) => prev - 1)
        setSelectedImage(images[selectedImageIndex - 1])
      } else {
        setSelectedImageIndex((prev) => prev + 1)
        setSelectedImage(images[selectedImageIndex + 1])
      }
    },
    [images, selectedImageIndex]
  )

  const handleImageClick = useCallback(
    (image: HttpTypes.StoreProductImage) => {
      setSelectedImage(image)
      setSelectedImageIndex(images.findIndex((img) => img.id === image.id))
    },
    [images]
  )

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement instanceof HTMLInputElement) {
        return
      }

      if (e.key === "ArrowLeft") {
        handleArrowClick("left")
      } else if (e.key === "ArrowRight") {
        handleArrowClick("right")
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [handleArrowClick])

  const selectedUrl = resolveProductImage(selectedImage.url)
  const background = getPackshotBackground(product)
  const isComposite = !!background && !!selectedUrl && isCutoutImage(selectedUrl)
  const selectedAlt =
    (("metadata" in selectedImage && (selectedImage.metadata?.alt as string)) || "") ||
    product.title

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {isComposite ? (
        <div className="relative w-full bg-paper pb-[15%]" id={selectedImage.id}>
          <div className="relative aspect-[3/2] w-full">
            <Image
              src={background}
              priority
              className="object-cover object-center"
              alt=""
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1500px) 60vw, 850px"
            />
            {/* Bag: 66% of the photo height, 30% of it hanging below the photo edge */}
            <div
              className="absolute left-1/2 h-[66%] -translate-x-1/2"
              style={{ bottom: "-19.8%", aspectRatio: "714 / 1180" }}
            >
              <div
                aria-hidden="true"
                className="absolute bottom-[1%] left-1/2 h-[5%] w-[90%] -translate-x-1/2 rounded-[50%] bg-ink/15 blur-md"
              />
              <Image
                key={selectedImage.id}
                src={selectedUrl}
                priority
                className="object-contain object-bottom"
                alt={selectedAlt}
                fill
                sizes="(max-width: 767px) 45vw, 300px"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative aspect-square w-full bg-paper-deep" id={selectedImage.id}>
          {!!selectedUrl && (
            <Image
              src={selectedUrl}
              priority
              className={
                isCutoutImage(selectedUrl)
                  ? "object-contain p-[12%]"
                  : "object-contain p-6 small:p-10"
              }
              alt={selectedAlt}
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1500px) 60vw, 850px"
            />
          )}
        </div>
      )}
      {images.length > 1 && (
        <div className="flex items-center justify-between gap-3">
          <ul className="flex gap-2 overflow-x-auto p-1">
            {images.map((image, index) => (
              <li key={image.id} className="shrink-0">
                <button
                  type="button"
                  className={clx(
                    "flex size-12 items-center justify-center border bg-paper-deep",
                    index === selectedImageIndex ? "border-ink" : "border-transparent hover:border-ink-muted"
                  )}
                  onClick={() => handleImageClick(image)}
                  aria-pressed={index === selectedImageIndex}
                  aria-label={t("showImage", { number: index + 1 })}
                >
                  <span className="relative block size-full">
                    <Image
                      src={resolveProductImage(image.url)}
                      alt=""
                      fill
                      sizes="48px"
                      className={
                        isCutoutImage(image.url) ? "object-contain p-[12%]" : "object-contain p-1.5"
                      }
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label={t("previousImage")}
              disabled={selectedImageIndex === 0}
              className="btn-secondary min-w-control px-0"
              onClick={() => handleArrowClick("left")}
            >
              <ArrowLeftMini aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t("nextImage")}
              disabled={selectedImageIndex === images.length - 1}
              className="btn-secondary min-w-control px-0"
              onClick={() => handleArrowClick("right")}
            >
              <ArrowRightMini aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ImageGallery
