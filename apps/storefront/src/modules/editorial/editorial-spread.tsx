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
  id,
}: EditorialSpreadProps) {
  const aspectClass =
    imageAspect === "portrait"
      ? "aspect-[4/5]"
      : imageAspect === "wide"
        ? "aspect-[16/10]"
        : "aspect-[4/3]"

  return (
    <section
      id={id}
      className={clx("border-b border-mist", SURFACE_CLASS[surface])}
    >
      <div className="content-container py-14 small:py-24 grid small:grid-cols-12 gap-10 small:gap-12 items-center">
        <figure
          className={clx(
            "small:col-span-6 w-full",
            imagePosition === "left"
              ? "small:col-start-1 small:row-start-1 small:pr-4"
              : "small:col-start-7 small:row-start-1 small:pl-4"
          )}
        >
          <div
            className={clx(
              "relative w-full overflow-hidden border border-mist bg-paper-deep",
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
            <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted max-w-[520px]">
              {imageCaption}
            </figcaption>
          )}
        </figure>

        <div
          className={clx(
            "small:col-span-6 w-full max-w-[480px] flex flex-col gap-5",
            imagePosition === "left"
              ? "small:col-start-7 small:row-start-1 small:pl-6"
              : "small:col-start-1 small:row-start-1"
          )}
        >
          <div className="flex flex-col gap-2.5">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl small:text-[2.75rem] leading-[1.08]">
              {title}
            </h2>
          </div>
          <div className="flex flex-col gap-4 text-base text-ink-soft leading-relaxed">
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}
