import Image from "next/image"
import React from "react"

import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"

type EditorialTitleHeaderProps = {
  eyebrow: string
  title: string
  intro?: React.ReactNode
  image?: string
  imageAlt?: string
  imageCaption?: string
  imageAspect?: "wide" | "landscape"
  imagePriority?: boolean
  surface?: "paper" | "paper-light"
}

/**
 * Quiet serif page header with 20px mobile / 48px desktop gutters and a
 * constrained reading column. Supports an optional wide documentary frame.
 */
export function EditorialTitleHeader({
  eyebrow,
  title,
  intro,
  image,
  imageAlt = "",
  imageCaption,
  imageAspect = "wide",
  imagePriority = true,
  surface = "paper",
}: EditorialTitleHeaderProps) {
  return (
    <header
      className={clx(
        "border-b border-mist",
        surface === "paper-light" ? "bg-paper-light" : "bg-paper"
      )}
    >
      <div className="content-container py-12 small:py-20">
        <div className="grid small:grid-cols-12 gap-6 small:gap-10 items-end">
          <div className="small:col-span-6 flex flex-col gap-3">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="editorial-heading text-4xl xsmall:text-5xl small:text-[3.75rem] leading-[1.06]">
              {title}
            </h1>
          </div>
          {intro && (
            <div className="small:col-span-6 small:justify-self-end w-full max-w-[480px] text-base text-ink-soft leading-relaxed flex flex-col gap-4">
              {intro}
            </div>
          )}
        </div>

        {image && (
          <figure className="mt-10 small:mt-14">
            <div
              className={clx(
                "relative w-full overflow-hidden border border-mist bg-paper-deep",
                imageAspect === "wide"
                  ? "aspect-[16/10] small:aspect-[2/1]"
                  : "aspect-[4/3] small:aspect-[16/9]"
              )}
            >
              <Image
                src={image}
                alt={imageAlt}
                fill
                priority={imagePriority}
                fetchPriority={imagePriority ? "high" : undefined}
                sizes="(min-width: 1440px) 1344px, (min-width: 1024px) 92vw, 100vw"
                className="object-cover object-center"
              />
            </div>
            {imageCaption && (
              <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                {imageCaption}
              </figcaption>
            )}
          </figure>
        )}
      </div>
    </header>
  )
}

type EditorialSplitHeaderProps = {
  eyebrow: string
  title: string
  intro: React.ReactNode
  actions?: React.ReactNode
  meta?: React.ReactNode
  image: string
  imageAlt: string
  imageCaption?: string
  imageAspect?: "portrait" | "landscape"
  imageClassName?: string
  surface?: "paper" | "paper-light"
}

/**
 * Editorial opening spread: constrained reading column beside a generous
 * portrait or landscape photograph.
 */
export function EditorialSplitHeader({
  eyebrow,
  title,
  intro,
  actions,
  meta,
  image,
  imageAlt,
  imageCaption,
  imageAspect = "portrait",
  imageClassName = "object-cover object-center",
  surface = "paper",
}: EditorialSplitHeaderProps) {
  return (
    <header
      className={clx(
        "border-b border-mist",
        surface === "paper-light" ? "bg-paper-light" : "bg-paper"
      )}
    >
      <div className="content-container py-12 small:py-20 grid small:grid-cols-12 gap-10 small:gap-12 items-center">
        <div className="small:col-span-6 flex flex-col gap-5 max-w-[480px]">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="editorial-heading text-4xl xsmall:text-5xl small:text-[3.75rem] leading-[1.06]">
            {title}
          </h1>
          <div className="text-base text-ink-soft leading-relaxed flex flex-col gap-4">
            {intro}
          </div>
          {actions && <div className="pt-1 flex flex-wrap gap-3">{actions}</div>}
          {meta && <div className="pt-4 border-t border-mist">{meta}</div>}
        </div>

        <figure className="small:col-span-6 small:justify-self-end w-full max-w-[560px]">
          <div
            className={clx(
              "relative w-full overflow-hidden border border-mist bg-paper-deep",
              imageAspect === "portrait"
                ? "aspect-[4/5]"
                : "aspect-[4/3] small:aspect-[5/4]"
            )}
          >
            <Image
              src={image}
              alt={imageAlt}
              fill
              priority
              fetchPriority="high"
              sizes="(min-width: 1024px) 44vw, 100vw"
              className={imageClassName}
            />
          </div>
          {imageCaption && (
            <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              {imageCaption}
            </figcaption>
          )}
        </figure>
      </div>
    </header>
  )
}
