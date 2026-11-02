import { brand, fanjingshan, photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import Image from "next/image"

const Hero = () => {
  return (
    <section className="relative w-full min-h-[78vh] small:min-h-[86vh] flex items-end border-b-rule border-ink overflow-hidden">
      <Image
        src={photos.caveOverlook}
        alt="A temple-topped peak of Fanjing Mountain rising above the clouds, framed by a rock overhang"
        fill
        priority
        sizes="100vw"
        className="object-cover object-[60%_center]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />

      <div className="content-container relative z-10 pb-10 small:pb-16">
        <div className="bg-paper label-box max-w-xl" data-testid="hero-panel">
          <div className="grid grid-cols-[1fr_auto] border-b-rule border-ink">
            <div className="bg-ink text-paper px-4 py-3">
              <Eyebrow className="text-paper/80">
                {fanjingshan.name} · {fanjingshan.province}
              </Eyebrow>
            </div>
            <div className="px-4 py-3 border-l-rule border-ink">
              <Eyebrow className="text-ink">UNESCO WHS</Eyebrow>
            </div>
          </div>
          <div className="px-5 py-6 small:px-7 small:py-8 flex flex-col gap-5">
            <h1 className="display text-5xl small:text-7xl">{brand.tagline}</h1>
            <p className="text-base small:text-lg leading-relaxed text-ink-soft">
              Matcha grown inside {fanjingshan.name}, a UNESCO World Heritage
              Site in {fanjingshan.province}. {brand.farming}
            </p>
            <div className="flex flex-col xsmall:flex-row gap-3">
              <LocalizedClientLink href="/find-your-matcha" className="btn-ink">
                Find your grade
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/products/fanjingshan-flight"
                className="btn-outline"
              >
                Try all six: the Flight
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
