import { brand, fanjingshan, photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

const Hero = () => {
  return (
    <section className="relative flex h-[64svh] min-h-[440px] max-h-[620px] w-full items-end overflow-hidden bg-ink small:h-[62svh] small:min-h-[540px] small:max-h-[700px]">
      <Image
        src={photos.teaGarden}
        alt="Terraced green tea rows on the slopes of Fanjing Mountain"
        fill
        priority
        sizes="100vw"
        className="object-cover object-[42%_40%] small:object-[50%_46%]"
      />
      {/* A soft scrim keeps the headline legible without boxing it in. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent"
      />
      <div className="content-container relative pb-10 small:pb-16">
        <div
          className="inverse-surface flex max-w-xl flex-col items-start gap-3 text-paper small:gap-4"
          data-testid="hero-panel"
        >
          <h1 className="display text-balance text-storefront-section small:text-storefront-display">
            {brand.tagline}
          </h1>
          <p className="text-storefront-small">
            We grow our tea on {fanjingshan.name}, Guizhou.
          </p>
          <LocalizedClientLink
            href="/store"
            className="btn-secondary mt-1"
          >
            Shop the tea
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}

export default Hero
