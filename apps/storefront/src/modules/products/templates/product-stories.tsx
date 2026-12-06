import { photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductStory from "@modules/products/components/product-story"
import TinReveal from "@modules/products/components/tin-reveal"

const linkClass = "self-start underline underline-offset-4 hover:text-matcha-dark"

function OriginStory() {
  return (
    <ProductStory
      title="Grown on Fanjing Mountain"
      image={photos.teaGardenFarm}
      imageAlt="Terraced tea rows and traditional tiled-roof farm buildings on the slopes of Fanjing Mountain"
      imageAspect="landscape"
    >
      <p>
        Our family grows tea in a small garden inside the Fanjing Mountain World
        Heritage Site in Guizhou.
      </p>
      <LocalizedClientLink href="/origin" className={linkClass}>
        Read our origin story
      </LocalizedClientLink>
    </ProductStory>
  )
}

function GardenStory({ hojicha }: { hojicha: boolean }) {
  return (
    <>
      <ProductStory
        title="The craft begins with the tree"
        image={photos.teaTreesInMist}
        imageAlt="Terraced green tea rows winding up a misty forested slope framed by native trees on Fanjing Mountain"
        imagePosition="right"
        imageAspect="portrait"
      >
        <p>Our trees rest in rotation, so each one can recover after picking.</p>
      </ProductStory>
      <ProductStory
        title="Picked by hand"
        image={hojicha ? photos.basketLeaves : photos.basketYoungLeaves}
        imageAlt="Freshly picked tea leaves in a woven basket"
        imagePosition="left"
        imageAspect="landscape"
      >
        <p>
          We pick in spring and summer, take only what is needed, and leave the
          rest on the tree.
        </p>
      </ProductStory>
    </>
  )
}

function BrewStory({
  hojicha,
  tea,
  showTin,
}: {
  hojicha: boolean
  tea: boolean
  showTin: boolean
}) {
  const imagePosition = tea && showTin ? "left" : "right"

  return hojicha ? (
    <ProductStory
      title="Make a latte"
      image={photos.hojichaPowder}
      imageAlt="Finely milled hojicha powder"
      imagePosition={imagePosition}
    >
      <p>
        Whisk the hojicha with hot water into a smooth paste, then top with
        steamed milk.
      </p>
      <LocalizedClientLink href="/brew/hojicha-latte" className={linkClass}>
        Explore the Brew guide
      </LocalizedClientLink>
    </ProductStory>
  ) : (
    <ProductStory
      title="Whisk a bowl"
      image={photos.whiskInFoam}
      imageAlt="The tines of a bamboo whisk in bright green matcha foam"
      imagePosition={imagePosition}
    >
      <p>Whisk briskly from the wrist in a W motion until a fine foam forms.</p>
      <LocalizedClientLink href="/brew" className={linkClass}>
        Explore the Brew guide
      </LocalizedClientLink>
    </ProductStory>
  )
}

/** The stories under a product: origin, garden, tin and brewing for teas, brewing for teaware. */
export default function ProductStories({
  tea,
  hojicha = false,
  showTin = true,
}: {
  tea: boolean
  hojicha?: boolean
  showTin?: boolean
}) {
  return (
    <div className="pb-8 small:pb-16">
      {tea ? (
        <>
          <OriginStory />
          <GardenStory hojicha={hojicha} />
          {showTin && <TinReveal />}
        </>
      ) : (
        <ProductStory
          title="Sift before you whisk"
          image={photos.sifting}
          imageAlt="A fine sieve sifting matcha into a tea bowl"
        >
          <p>Sift the tea into a wide bowl so the powder blends smoothly with the water.</p>
        </ProductStory>
      )}
      <BrewStory hojicha={hojicha} tea={tea} showTin={showTin} />
    </div>
  )
}
