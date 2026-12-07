import { brand, fanjingshan, photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

const Hero = () => {
  return (
    <>
      <section className="relative flex h-[64svh] min-h-[min(440px,calc(100svh-6rem))] max-h-[620px] w-full items-end overflow-hidden bg-ink small:h-[62svh] small:min-h-[min(540px,calc(100svh-6rem))] small:max-h-[700px]">
        {/* The hero is the homepage's LCP candidate. Keep its mobile
            transformation small enough for a constrained connection while
            retaining the responsive width selection from `sizes`. */}
        <Image
          src={photos.teaGarden}
          alt="Terraced green tea rows on the slopes of Fanjing Mountain"
          fill
          priority
          fetchPriority="high"
          quality={55}
          sizes="100vw"
          className="object-cover object-[42%_40%] small:object-[50%_46%]"
        />
        {/* A soft scrim keeps the headline legible without boxing it in. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent"
        />
        {/* The bottom edge is the darkest part of the photo at every size, so the text
            sits there and the button goes beside it, or under the photo on phones. */}
        <div
          className="content-container inverse-surface relative flex items-end justify-between gap-6 pb-5 text-paper small:pb-7"
          data-testid="hero-panel"
        >
          <div className="flex max-w-xl flex-col gap-1.5 small:gap-2">
            <h1 className="display text-balance text-storefront-section small:text-storefront-display">
              {brand.tagline}
            </h1>
            <p className="text-storefront-small">
              From our tea farm on {fanjingshan.name}, Guizhou.
            </p>
          </div>
          <LocalizedClientLink
            href="/#lineup"
            className="btn-secondary hidden shrink-0 xsmall:inline-flex"
          >
            Shop the tea
          </LocalizedClientLink>
        </div>
      </section>
      <div className="content-container pt-5 xsmall:hidden">
        <LocalizedClientLink href="/#lineup" className="btn-ink w-full">
          Shop the tea
        </LocalizedClientLink>
      </div>
    </>
  )
}

export default Hero
