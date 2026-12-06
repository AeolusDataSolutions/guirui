"use client"

import Image from "next/image"
import type { Hit as HitType } from "instantsearch.js"

import { isCutoutImage } from "@lib/util/packshot"
import { resolveProductImage } from "@lib/editorial-images"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import { Text } from "@modules/common/components/ui"
import { isPostHogConfigured } from "@modules/layout/components/cookie-notice"
import posthog from "posthog-js"

export type ProductHit = HitType<{
  title: string | null
  handle: string | null
  thumbnail: string | null
}>

type SearchHitProps = {
  hit: ProductHit
  onNavigate?: () => void
}

const SearchHit = ({ hit, onNavigate }: SearchHitProps) => {
  if (!hit.handle) {
    return null
  }

  const image = resolveProductImage(hit.thumbnail)

  const handleNavigate = () => {
    if (isPostHogConfigured()) {
      posthog.capture("product_search_result_selected", {
        product_handle: hit.handle,
      })
    }
    onNavigate?.()
  }

  return (
    <li>
      <LocalizedClientLink
        href={`/products/${hit.handle}`}
        onClick={handleNavigate}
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
        <Text className="txt-medium text-ink line-clamp-2">
          {hit.title}
        </Text>
      </LocalizedClientLink>
    </li>
  )
}

export default SearchHit
