import Image from "next/image"
import React from "react"

import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"

type EditorialSpreadProps = {
  eyebrow: string
  title: string
  children: React.ReactNode
  image: string
  imageAlt: string
  imageCaption?: string
  imagePosition?: "left" | "right"
  imageAspect?: "portrait" | "landscape" | "wide"
  imageClassName?: string
  surface?: "paper" | "paper-deep" | "paper-light"
  /** Photos that belong to this chapter, shown under its text. */
  gallery?: React.ReactNode
  id?: string
}

const SURFACE_CLASS: Record<NonNullable<EditorialSpreadProps["surface"]>, string> = {
  paper: "bg-paper",
  "paper-deep": "bg-paper-deep/55",
  "paper-light": "bg-paper-light",
}

/**
 * Alternating editorial chapter pairing a portrait-friendly photograph with a
 * 420–520px reading column and understated 1px mist divider rules.
 * Stacked, every chapter reads heading, photo, text. Side by side, the empty
 * outer rows centre the heading and text on the photo.
 */
export function EditorialSpread({
  eyebrow,
  title,
  children,
  image,
  imageAlt,
  imageCaption,
  imagePosition = "left",
  imageAspect = "portrait",
  imageClassName = "object-cover object-center",
  surface = "paper",
  gallery,
  id,
}: EditorialSpreadProps) {
  const aspectClass =
    imageAspect === "portrait"
      ? "aspect-square small:aspect-[4/5]"
      : imageAspect === "wide"
        ? "aspect-[16/10]"
        : "aspect-[4/3]"

  const textColumn = clx(
    "w-full max-w-[480px] small:col-span-6",
    imagePosition === "left"
      ? "small:col-start-7 small:pl-6"
      : "small:col-start-1"
  )

  return (
    <section
      id={id}
      className={clx("border-b border-mist", SURFACE_CLASS[surface])}
    >
      <div className="content-container grid gap-6 py-14 small:grid-cols-12 small:grid-rows-[1fr_auto_auto_1fr] small:gap-x-6 small:gap-y-0 small:py-24">
        <div className={clx("flex flex-col gap-2.5 small:row-start-2", textColumn)}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
            {title}
          </h2>
        </div>
        <figure
          className={clx(
            "w-full small:col-span-6 small:row-span-full small:self-center",
            imagePosition === "left"
              ? "small:col-start-1 small:pr-4"
              : "small:col-start-7 small:pl-4"
          )}
        >
          <div
            className={clx(
              "relative w-full overflow-hidden bg-paper-deep",
              aspectClass,
              imageAspect === "portrait" && "max-w-[520px] mx-auto small:mx-0"
            )}
          >
            <Image
              src={image}
              alt={imageAlt}
              fill
              loading="lazy"
              sizes="(min-width: 1024px) 44vw, 100vw"
              className={imageClassName}
            />
          </div>
          {imageCaption && (
            <figcaption className="mt-3 max-w-prose text-storefront-small text-ink-muted">
              {imageCaption}
            </figcaption>
          )}
        </figure>

        <div
          className={clx(
            "flex flex-col small:row-start-3 small:pt-5",
            textColumn
          )}
        >
          <div className="flex max-w-prose flex-col gap-4 text-storefront-body text-ink-muted">
            {children}
          </div>
        </div>
      </div>
      {gallery && (
        <div className="content-container pb-14 small:border-t small:border-mist small:py-16">
          {gallery}
        </div>
      )}
    </section>
  )
}
