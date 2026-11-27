import Image from "next/image"

import { getEditorialProductImage, resolveProductImage } from "@lib/editorial-images"
import { gradeCode } from "@lib/util/grade"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import React from "react"

export type EditorialProductCardProps = {
  href: string
  handle?: string | null
  title: string | null | undefined
  subtitle?: string | null
  thumbnail?: string | null
  images?: ({ url?: string | null } | null)[] | null
  gradeLevel?: number | null
  gradeName?: string | null
  isHojicha?: boolean
  useLine?: string | null
  priceNode?: React.ReactNode
  metaRight?: React.ReactNode
  priority?: boolean
  sizes?: string
  compact?: boolean
  featured?: boolean
}

export default function EditorialProductCard({
  href,
  handle,
  title,
  subtitle,
  thumbnail,
  images,
  gradeLevel,
  gradeName,
  isHojicha = false,
  useLine,
  priceNode,
  metaRight,
  priority = false,
  sizes = "(min-width: 1024px) 30vw, 46vw",
  compact = false,
  featured = false,
}: EditorialProductCardProps) {
  const imageSrc =
    getEditorialProductImage(handle) ||
    resolveProductImage(thumbnail || images?.find((image) => image?.url)?.url)
  const displayTitle = gradeLevel && gradeName ? gradeName : title || ""
  const altText = title
    ? subtitle
      ? `${title} — ${subtitle}`
      : title
    : "Product photograph"

  return (
    <article data-testid="product-wrapper" className="group flex flex-col h-full">
      <LocalizedClientLink
        href={href}
        className="flex flex-col h-full focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
      >
        <div
          className={clx(
            "relative aspect-square w-full overflow-hidden border border-mist/90 transition-colors duration-300 group-hover:border-mist-strong",
            featured && "small:aspect-[4/3]",
            isHojicha ? "bg-paper-deep" : "bg-paper-light"
          )}
        >
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={altText}
              fill
              priority={priority}
              sizes={sizes}
              className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              draggable={false}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-ink-muted">
              <PlaceholderImage size={24} />
            </div>
          )}
        </div>

        <div
          className={clx(
            "flex flex-col flex-1 gap-1.5",
            compact ? "pt-3" : "pt-4"
          )}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3
              className={clx(
                "flex items-baseline gap-2 min-w-0 font-serif font-normal text-ink group-hover:text-matcha-dark transition-colors",
                compact ? "text-base small:text-lg" : "text-lg xsmall:text-xl",
                featured && "small:text-3xl"
              )}
              data-testid="product-title"
            >
              {gradeLevel ? (
                <>
                  <span className="font-display text-sm tracking-wide text-ink-muted tabular-nums shrink-0">
                    {gradeCode(gradeLevel)}
                  </span>{" "}
                  <span>{displayTitle}</span>
                </>
              ) : (
                <span>{displayTitle}</span>
              )}
            </h3>

            {priceNode && (
              <div className="font-mono text-xs small:text-sm text-ink tabular-nums shrink-0">
                {priceNode}
              </div>
            )}
          </div>

          {subtitle && (
            <p className="text-xs small:text-sm text-ink-soft leading-snug">
              {subtitle}
            </p>
          )}

          {(useLine || metaRight) && (
            <div className="mt-auto pt-3 border-t border-mist flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-[10px] xsmall:text-[11px] uppercase tracking-[0.1em] text-ink-muted">
              <span>{useLine}</span>
              {metaRight && <span className="tabular-nums">{metaRight}</span>}
            </div>
          )}
        </div>
      </LocalizedClientLink>
    </article>
  )
}
