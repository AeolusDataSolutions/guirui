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
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-t from-[#1E1A16]/80 via-[#1E1A16]/25 to-[#1E1A16]/10 small:from-[#1E1A16]/70 small:via-[#1E1A16]/18 small:to-transparent"
      />

      <div className="content-container relative z-10 pb-10 small:pb-16">
        <div
          className="max-w-xl flex flex-col items-start gap-4 small:gap-5"
          data-testid="hero-panel"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-paper-light/85">
            {fanjingshan.name} · {fanjingshan.province}
          </p>
          <h1 className="max-w-[17ch] text-balance font-serif text-[2.5rem] font-normal leading-[1.06] tracking-[-0.015em] text-paper-light xsmall:text-5xl small:text-6xl">
            {brand.tagline}
          </h1>
          <LocalizedClientLink
            href="/store"
            className="group inline-flex min-h-11 items-center gap-3 bg-paper-light px-5 py-3 text-xs font-medium text-ink transition-colors hover:bg-matcha-pale"
          >
            <span>Explore the matcha</span>
            <span
              aria-hidden
              className="transition-transform duration-300 group-hover:translate-x-1"
            >
              →
            </span>
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}

export default Hero
