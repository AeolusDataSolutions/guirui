import Image from "next/image"
import type { ReactNode } from "react"

import { isCutoutImage } from "@lib/util/packshot"
import { resolveProductImage } from "@lib/editorial-images"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"

type EditorialProductCardProps = {
  href: string
  title: string | null | undefined
  meta?: string | null
  thumbnail?: string | null
  images?: ({ url?: string | null } | null)[] | null
  priceNode?: ReactNode
  priority?: boolean
  sizes?: string
}

export default function EditorialProductCard({
  href,
  title,
  meta,
  thumbnail,
  images,
  priceNode,
  priority = false,
  sizes = "(min-width: 1024px) 30vw, 46vw",
}: EditorialProductCardProps) {
  const imageSrc = resolveProductImage(
    thumbnail || images?.find((image) => image?.url)?.url
  )

  return (
    <article data-testid="product-wrapper" className="h-full">
      <LocalizedClientLink href={href} className="group block h-full">
        <div className="relative aspect-square w-full overflow-hidden bg-paper-deep">
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={title || "Product photograph"}
              fill
              priority={priority}
              sizes={sizes}
              className={isCutoutImage(imageSrc) ? "object-contain object-center p-[12%]" : "object-contain object-center"}
              draggable={false}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-ink-muted">
              <PlaceholderImage size={24} />
            </div>
          )}
        </div>
        <div className="space-y-1 pt-3">
          <h3
            className="font-serif text-storefront-card font-normal tracking-[-0.02em] text-ink underline-offset-4 group-hover:underline small:text-storefront-card-lg"
            data-testid="product-title"
          >
            {title}
          </h3>
          {meta && <p className="text-storefront-small leading-snug text-ink-muted">{meta}</p>}
          {priceNode && <p className="text-storefront-small tabular-nums">{priceNode}</p>}
        </div>
      </LocalizedClientLink>
    </article>
  )
}
