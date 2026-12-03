import { PREP_ILLUSTRATIONS } from "@lib/preparation"
import AiImageCaption from "@modules/common/components/ai-image-caption"
import { Eyebrow } from "@modules/common/components/label"
import Image from "next/image"

const INTRO =
  "Good matcha needs three things: water that is hot but not boiling, a bamboo whisk, and about a minute."

/**
 * Full-bleed painting. The upper-left of the silk is empty, so on wide
 * screens the title sits over it; on narrow screens it stacks below.
 */
export default function BrewHero() {
  const { src, alt } = PREP_ILLUSTRATIONS.hero

  return (
    <header className="relative border-b border-mist bg-paper">
      <div className="relative aspect-[4/3] max-h-[78vh] w-full small:aspect-video">
        <Image
          src={src}
          alt={alt}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>
      <div className="content-container py-1.5">
        <AiImageCaption className="mt-0" />
      </div>
      <div className="content-container py-12 small:absolute small:inset-x-0 small:top-0 small:py-16">
        <div className="flex max-w-md flex-col gap-3 small:bg-paper small:p-6">
          <Eyebrow>Brew</Eyebrow>
          <h1 className="display text-storefront-section small:text-storefront-display">
            Sift. Pour. Whisk.
          </h1>
          <p className="max-w-sm text-ink-soft">
            {INTRO}
          </p>
        </div>
      </div>
    </header>
  )
}
