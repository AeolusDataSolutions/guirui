import { photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { EditorialSpread } from "@modules/editorial/editorial-spread"

export default function ProductStories({ tea }: { tea: boolean }) {
  return (
    <div className="border-t border-mist">
      {tea ? (
        <>
          <EditorialSpread
            eyebrow="Origin"
            title="Grown on Fanjing Mountain"
            image={photos.teaGarden}
            imageAlt="Tea bushes in the Guirui garden on Fanjing Mountain"
            imageAspect="landscape"
          >
            <p>Our family grows tea in a small garden inside the Fanjing Mountain World Heritage Site in Guizhou.</p>
          </EditorialSpread>
          <EditorialSpread
            eyebrow="Packaging"
            title="A tin you keep"
            image="/images/products/qiancha-ceremonial-tin.webp"
            imageAlt="Illustration of an unlabelled tin of tea powder"
            imageCaption="Tea tin illustration"
            imagePosition="right"
            imageAspect="landscape"
            imageClassName="object-contain"
          >
            <p>The brushed aluminium tin holds a replaceable sealed cartridge. Each tin ships in a square protective box.</p>
          </EditorialSpread>
        </>
      ) : (
        <EditorialSpread
          eyebrow="Preparation"
          title="Sift before you whisk"
          image={photos.sifting}
          imageAlt="A fine sieve sifting matcha into a tea bowl"
          imageAspect="landscape"
        >
          <p>Sift the tea into a wide bowl so the powder blends smoothly with the water.</p>
        </EditorialSpread>
      )}
      <EditorialSpread
        eyebrow="Brew"
        title="Whisk a bowl"
        image={photos.whisking}
        imageAlt="A bamboo whisk frothing matcha in a tea bowl"
        imagePosition={tea ? "left" : "right"}
        imageAspect="landscape"
      >
        <p>Whisk briskly from the wrist in a W motion until a fine foam forms.</p>
        <LocalizedClientLink href="/brew" className="self-start underline underline-offset-4 hover:text-matcha-dark">
          Explore the Brew guide
        </LocalizedClientLink>
      </EditorialSpread>
    </div>
  )
}
