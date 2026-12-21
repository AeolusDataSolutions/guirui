import Image from "next/image"
import type { ReactNode } from "react"

import StoryPicture from "@modules/common/components/story-picture"
import { photos } from "@lib/brand"
import { clx } from "@modules/common/components/ui"

const storyCards: Record<string, string> = {
  [photos.teaGardenFarm]: "/images/guirui/tea-garden-farm-card.avif",
  [photos.teaTreesInMist]: "/images/guirui/tea-trees-in-mist-card.avif",
}

type ProductStoryProps = {
  title: string
  image: string
  imageAlt: string
  imagePosition?: "left" | "right"
  imageAspect?: "portrait" | "landscape"
  imageClassName?: string
  children: ReactNode
}

/**
 * One photo set in from the margin, with a short text beside it and no rules.
 * Stacked, it always reads heading, photo, text. Side by side, the empty outer
 * rows centre the heading and text on the photo.
 */
export default function ProductStory({
  title,
  image,
  imageAlt,
  imagePosition = "left",
  imageAspect = "portrait",
  imageClassName = "object-center",
  children,
}: ProductStoryProps) {
  const left = imagePosition === "left"
  const textColumn = left
    ? "small:col-span-5 small:col-start-7"
    : "small:col-span-5 small:col-start-2"
  return (
    <section className="content-container grid gap-5 py-12 small:grid-cols-12 small:grid-rows-[1fr_auto_auto_1fr] small:gap-x-6 small:gap-y-0 small:py-16">
      <h2
        className={clx(
          "editorial-heading max-w-[400px] text-storefront-mobile-heading small:row-start-2",
          textColumn
        )}
      >
        {title}
      </h2>
      <div
        className={clx(
          "relative w-full overflow-hidden bg-paper-deep small:row-span-full small:self-center",
          imageAspect === "portrait" ? "aspect-[4/5]" : "aspect-[4/3]",
          left ? "small:col-span-5 small:col-start-1" : "small:col-span-5 small:col-start-8"
        )}
      >
        <StoryPicture>
          {storyCards[image] && (
            <source type="image/avif" media="(max-width: 767px)" srcSet={storyCards[image]} />
          )}
          <Image
            src={image}
            alt={imageAlt}
            fill
            loading="lazy"
            fetchPriority="low"
            sizes="(min-width: 1024px) 40vw, 100vw"
            className={clx("object-cover", imageClassName)}
          />
        </StoryPicture>
      </div>
      <div
        className={clx(
          "flex max-w-[400px] flex-col gap-4 text-storefront-body text-ink-muted small:row-start-3 small:pt-3",
          textColumn
        )}
      >
        {children}
      </div>
    </section>
  )
}
