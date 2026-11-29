import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function OriginTeaser() {
  return (
    <section className="border-t border-mist bg-paper grid small:grid-cols-12">
      <div className="small:col-span-7 relative min-h-[380px] xsmall:min-h-[460px] small:min-h-[600px] border-b small:border-b-0 small:border-r border-mist overflow-hidden bg-paper-deep">
        <Image
          src={photos.caveOverlook}
          alt="A temple-topped peak of Fanjing Mountain rising above the clouds, framed by a rock overhang"
          fill
          sizes="(min-width: 1024px) 58vw, 100vw"
          className="object-cover object-center"
        />
      </div>

      <div className="small:col-span-5 flex flex-col justify-center gap-6 px-5 py-14 small:px-12 large:px-16 small:py-20">
        <Eyebrow>Origin · {fanjingshan.province}</Eyebrow>
        <h2 className="editorial-heading text-3xl xsmall:text-4xl small:text-[2.75rem]">
          A mountain that protects its tea
        </h2>
        <div className="flex flex-col gap-4 text-sm small:text-base text-ink-soft leading-relaxed max-w-lg">
          <p>
            {fanjingshan.name} rises out of the clouds of northeastern Guizhou.
            It has been a UNESCO Biosphere Reserve since{" "}
            {fanjingshan.biosphereYear} and a World Heritage Site since{" "}
            {fanjingshan.heritageYear}, home to ancient forests and species
            found nowhere else. Our farm sits entirely inside the protected
            site, so it can never grow bigger than the land allows.
          </p>
          <p>
            Whisked powdered tea began in Song-dynasty China, centuries before
            it travelled to Japan. {brand.farming}
          </p>
        </div>
        <LocalizedClientLink
          href="/origin"
          className="btn-outline self-start mt-1"
        >
          Read the origin story
        </LocalizedClientLink>
      </div>
    </section>
  )
}
