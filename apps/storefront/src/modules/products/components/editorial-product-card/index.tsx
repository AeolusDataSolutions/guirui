import Image from "next/image"
import type { ReactNode } from "react"

import { isCutoutImage } from "@lib/util/packshot"
import { resolveProductImage } from "@lib/editorial-images"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"

// Only these bundled cutouts have a 400px mobile rendition. Keep artwork
// revision queries and leave remote URLs and new catalog images untouched.
function mobileCardImage(src?: string | null) {
  if (!src) return
  const path = src.split(/[?#]/, 1)[0]
  if (
    path === "/images/products/guirui-tin-cutout.webp" ||
    path === "/images/products/ritual-preparation-set-hero-cutout.webp"
  ) {
    return src.replace("/images/products/", "/images/products/cards/")
  }
}

type EditorialProductCardProps = {
  href: string
  title: string | null | undefined
  meta?: string | null
  thumbnail?: string | null
  images?: ({ url?: string | null } | null)[] | null
  hoverImage?: string | null
  priceNode?: ReactNode
  priority?: boolean
  sizes?: string
  headingAs?: "h2" | "h3"
}

export default function EditorialProductCard({
  href,
  title,
  meta,
  thumbnail,
  images,
  hoverImage,
  priceNode,
  priority = false,
  sizes = "(min-width: 1024px) 30vw, 46vw",
  headingAs = "h3",
}: EditorialProductCardProps) {
  const Heading = headingAs
  const imageSrc = resolveProductImage(
    thumbnail || images?.find((image) => image?.url)?.url
  )

  const mobileSrc = mobileCardImage(imageSrc)
  const isCutout = isCutoutImage(imageSrc)
  // A Next priority preload would fetch the desktop fallback on phones.
  // Let the picture select its source before starting an eager request.
  const image = imageSrc ? (
    <Image
      src={imageSrc}
      alt={title || "Product photograph"}
      fill
      priority={priority && !mobileSrc}
      loading={priority && mobileSrc ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
      sizes={sizes}
      className={isCutout ? "object-contain object-center p-[12%]" : "object-contain object-center"}
      draggable={false}
    />
  ) : (
    <div className="absolute inset-0 flex items-center justify-center text-ink-muted">
      <PlaceholderImage size={24} />
    </div>
  )

  return (
    <article data-testid="product-wrapper" className="h-full">
      <LocalizedClientLink href={href} className="group block h-full">
        <div className={`relative aspect-square w-full overflow-hidden ${isCutout ? "" : "bg-paper"}`}>
          {mobileSrc ? (
            <picture>
              <source media="(max-width: 576px)" srcSet={mobileSrc} />
              {image}
            </picture>
          ) : image}
          {/* Only for devices that hover, so phones never download it. */}
          {hoverImage && (
            <div className="absolute inset-0 hidden opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity motion-safe:duration-300 [@media(hover:hover)]:block">
              <Image src={hoverImage} alt="" fill sizes={sizes} className="object-cover object-center" draggable={false} />
            </div>
          )}
        </div>
        <div className="space-y-1 pt-3">
          <Heading
            className="font-serif text-storefront-card font-normal tracking-[-0.02em] text-ink underline-offset-4 group-hover:underline small:text-storefront-card-lg"
            data-testid="product-title"
          >
            {title}
          </Heading>
          {meta && <p className="text-storefront-small leading-snug text-ink-muted">{meta}</p>}
          {priceNode && <p className="text-storefront-small tabular-nums">{priceNode}</p>}
        </div>
      </LocalizedClientLink>
    </article>
  )
}
