import Image from "next/image"
import type { ReactNode } from "react"

import { clx } from "@modules/common/components/ui"

type ProductStoryProps = {
  title: string
  image: string
  imageAlt: string
  imagePosition?: "left" | "right"
  imageAspect?: "portrait" | "landscape"
  imageClassName?: string
  children: ReactNode
}

/** One photo set in from the margin, with a short text beside it and no rules. */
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
  return (
    <section className="content-container grid items-center gap-8 py-12 small:grid-cols-12 small:gap-6 small:py-16">
      <div
        className={clx(
          "relative w-full overflow-hidden bg-paper-deep small:row-start-1",
          imageAspect === "portrait" ? "aspect-[4/5]" : "aspect-[4/3]",
          left ? "small:col-span-5 small:col-start-1" : "small:col-span-5 small:col-start-8"
        )}
      >
        <Image
          src={image}
          alt={imageAlt}
          fill
          loading="lazy"
          sizes="(min-width: 1024px) 40vw, 100vw"
          className={clx("object-cover", imageClassName)}
        />
      </div>
      <div
        className={clx(
          "flex max-w-[400px] flex-col gap-3 small:row-start-1",
          left ? "small:col-span-5 small:col-start-7" : "small:col-span-5 small:col-start-2"
        )}
      >
        <h2 className="editorial-heading text-storefront-mobile-heading">{title}</h2>
        <div className="flex flex-col gap-4 text-storefront-body text-ink-muted">{children}</div>
      </div>
    </section>
  )
}
