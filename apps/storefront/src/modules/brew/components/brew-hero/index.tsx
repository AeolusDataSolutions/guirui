import { PREP_ILLUSTRATIONS } from "@lib/preparation"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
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
    <header className="relative border-b-rule border-ink">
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
      <div className="content-container flex flex-col gap-3 py-10 small:absolute small:inset-x-0 small:top-0 small:py-14">
        <div className="flex max-w-md flex-col gap-3">
          <Eyebrow className="text-ink">Brew</Eyebrow>
          <DisplayHeading as="h1" className="text-6xl small:text-7xl">
            Sift. Pour. Whisk.
          </DisplayHeading>
          <p className="max-w-sm leading-relaxed text-ink-soft small:text-ink">
            {INTRO}
          </p>
        </div>
      </div>
    </header>
  )
}
