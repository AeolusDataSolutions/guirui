import { fanjingshan, photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import Image from "next/image"

export default function OriginTeaser() {
  return (
    <section className="border-b-rule border-ink grid small:grid-cols-2">
      <div className="relative min-h-[420px] small:min-h-[560px] border-b-rule small:border-b-0 small:border-r-rule border-ink">
        <Image
          src={photos.caveOverlook}
          alt="A temple-topped peak of Fanjing Mountain rising above the clouds, framed by a rock overhang"
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col justify-center gap-6 p-8 small:p-16">
        <Eyebrow>Origin · {fanjingshan.province}</Eyebrow>
        <DisplayHeading className="text-5xl small:text-6xl">
          A mountain that protects its tea
        </DisplayHeading>
        <p className="text-ink-soft leading-relaxed">
          {fanjingshan.name} rises out of the clouds of northeastern Guizhou. It
          has been a UNESCO Biosphere Reserve since {fanjingshan.biosphereYear}{" "}
          and a World Heritage Site since {fanjingshan.heritageYear}, home to
          ancient forests and species found nowhere else. Our farm sits entirely
          inside the protected site, so it can never grow bigger than the land
          allows.
        </p>
        <p className="text-ink-soft leading-relaxed">
          Whisked powdered tea began in Song-dynasty China, centuries before it
          travelled to Japan. Our matcha brings it back to the mountains where
          the tradition started.
        </p>
        <LocalizedClientLink href="/origin" className="btn-outline self-start">
          Read the origin story
        </LocalizedClientLink>
      </div>
    </section>
  )
}
