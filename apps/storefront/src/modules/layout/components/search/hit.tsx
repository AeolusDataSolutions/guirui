"use client"

import Image from "next/image"

import { captureEvent } from "@lib/analytics/posthog"
import { isCutoutImage } from "@lib/util/packshot"
import { resolveProductImage } from "@lib/editorial-images"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import { Text } from "@modules/common/components/ui"

export type SearchHitProduct = {
  id: string
  title: string | null | undefined
  handle: string | null | undefined
  thumbnail?: string | null
  priceLabel?: string | null
}

type SearchHitProps = {
  hit: SearchHitProduct
  onNavigate?: () => void
}

const SearchHit = ({ hit, onNavigate }: SearchHitProps) => {
  if (!hit.handle) {
    return null
  }

  const image = resolveProductImage(hit.thumbnail)

  return (
    <li>
      <LocalizedClientLink
        href={`/products/${hit.handle}`}
        onClick={() => {
          captureEvent("product_search_result_selected", {
            product_handle: hit.handle,
          })
          onNavigate?.()
        }}
        className="flex items-center gap-x-4 px-5 py-3 hover:bg-paper transition-colors"
        data-testid="search-hit-link"
      >
        <div className={`relative h-16 w-14 shrink-0 overflow-hidden border ${isCutoutImage(image) ? "border-transparent" : "border-mist bg-paper"}`}>
          {image ? (
            <Image
              src={image}
              alt=""
              fill
              sizes="56px"
              className={isCutoutImage(image) ? "object-contain object-center p-[12%]" : "object-cover object-center"}
              draggable={false}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-ink-muted">
              <PlaceholderImage size={20} />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Text className="txt-medium text-ink line-clamp-2">
            {hit.title}
          </Text>
          {hit.priceLabel ? (
            <Text
              className="text-xs text-ink-muted tabular-nums"
              data-testid="search-hit-price"
            >
              {hit.priceLabel}
            </Text>
          ) : null}
        </div>
      </LocalizedClientLink>
    </li>
  )
}

export default SearchHit
