import { photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductStory from "@modules/products/components/product-story"
import TinReveal from "@modules/products/components/tin-reveal"

const linkClass = "self-start underline underline-offset-4 hover:text-matcha-dark"

function OriginStory({ hojicha }: { hojicha: boolean }) {
  return (
    <ProductStory
      title="Grown on Fanjing Mountain"
      image={hojicha ? photos.pickersAmongRows : photos.pickerStrawHat}
      imageAlt={
        hojicha
          ? "Pickers working among the tea rows, seen from behind"
          : "A picker in a wide straw hat bending over the tea bushes"
      }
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
      {/* Stacked, this sentence joins the story below instead of floating between two photos. */}
      <section className="content-container hidden py-16 text-center small:block">
        <div className="mx-auto flex max-w-[640px] flex-col gap-3">
          <h2 className="editorial-heading text-storefront-mobile-heading">
            The craft begins with the tree
          </h2>
          <p className="text-storefront-body text-ink-muted">
            Our trees rest in rotation, so each one can recover after picking.
          </p>
        </div>
      </section>
      <ProductStory
        title="Picked by hand"
        image={hojicha ? photos.basketLeaves : photos.basketYoungLeaves}
        imageAlt="Freshly picked tea leaves in a woven basket"
        imagePosition="right"
        imageAspect="landscape"
      >
        <p className="small:hidden">
          Our trees rest in rotation, so each one can recover after picking.
        </p>
        <p>
          We pick in spring and summer, take only what is needed, and leave the
          rest on the tree.
        </p>
      </ProductStory>
    </>
  )
}

function BrewStory({ hojicha, tea }: { hojicha: boolean; tea: boolean }) {
  return hojicha ? (
    <ProductStory
      title="Make a latte"
      image={photos.hojichaPowder}
      imageAlt="Finely milled hojicha powder"
      imagePosition="left"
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
      imagePosition={tea ? "left" : "right"}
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
}: {
  tea: boolean
  hojicha?: boolean
}) {
  return (
    <div className="pb-8 small:pb-16">
      {tea ? (
        <>
          <OriginStory hojicha={hojicha} />
          <GardenStory hojicha={hojicha} />
          <TinReveal />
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
      <BrewStory hojicha={hojicha} tea={tea} />
    </div>
  )
}
