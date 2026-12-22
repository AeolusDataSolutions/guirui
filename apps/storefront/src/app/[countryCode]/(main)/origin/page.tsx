import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import ReferencePageSchema from "@modules/editorial/reference-page-schema"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { EditorialFacts } from "@modules/editorial/editorial-facts"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"
import { EditorialSpread } from "@modules/editorial/editorial-spread"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Our origin: Fanjing Mountain | ${brand.name}`
  const description = `We are a Tujia and Miao family growing tea on Fanjing Mountain, a UNESCO World Heritage Site in Guizhou, China. Grown on our mountain, by our family.`
  return {
    title,
    description,
    alternates: buildAlternates("/origin", countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: "/origin",
      countryCode,
    }),
  }
}

// Story copy comes from docs/brand/soul.md and must pass docs/brand-claims.md.

const THREE_HEARTS = [
  {
    name: "Craft",
    chinese: "匠心",
    text: "Care in the making, which for us begins with the tree.",
  },
  {
    name: "Patience",
    chinese: "恒心",
    text: "We grow only as fast as the trees and the village allow.",
  },
  {
    name: "Kindness",
    chinese: "仁心",
    text: "Love and kindness to the people and the land around us.",
  },
]

const GARDEN_PRACTICES = [
  {
    label: "Rest",
    value: "Our trees rest in rotation, so each one can recover after picking.",
  },
  {
    label: "Return",
    value:
      "Every few seasons we let a tree's leaves fall, so the nutrients go back to its roots.",
  },
  {
    label: "Company",
    value:
      "Tea grows among other native species, which helps keep pests down. We have never sprayed our trees.",
  },
  {
    label: "Soil",
    value:
      "We feed it with local plant ash and our own compost of fallen wood and leaves.",
  },
  {
    label: "Shading",
    value: "Before the spring harvest, to deepen colour and umami.",
  },
  {
    label: "Picking",
    value:
      "By hand, in spring and summer. We take only what is needed and leave the rest on the tree.",
  },
  {
    label: "Milling",
    value: "The leaves are steamed, dried and finely milled into powder.",
  },
]

const GARDEN_PHOTOS = [
  {
    src: photos.shadedRows,
    alt: "Long strips of shade netting covering rows of tea bushes",
    caption: "Rows under shade netting",
  },
  {
    src: photos.leavesUnderNetting,
    alt: "Close-up of green tea shoots growing under shade netting",
    caption: "Shoots beneath the netting",
  },
]

const MOUNTAIN_PHOTOS = [
  {
    src: photos.seaOfClouds,
    alt: "Pink rhododendrons on a green ridge of Fanjing Mountain above a sea of clouds",
    caption: "Rhododendrons above the clouds",
  },
  {
    src: photos.twinPeaks,
    alt: "Two temples on the split summit of a rock spire on Fanjing Mountain, seen from above in mist",
    caption: "Red Clouds Golden Summit from above",
  },
  {
    src: photos.cliffPavilion,
    alt: "A red temple pavilion on a green mountainside below misty cliffs",
    caption: "A pavilion below the cliffs",
  },
  {
    src: photos.summitTemple,
    alt: "Temple halls on the summit of Fanjing Mountain with clouds in the valley below",
    caption: "Temple halls near the summit",
  },
]

type Photo = { src: string; alt: string; caption: string }

function CaptionedPhoto({
  src,
  alt,
  caption,
  sizes,
  className,
  aspectClass = "aspect-[4/3]",
}: Photo & { sizes: string; className?: string; aspectClass?: string }) {
  return (
    <figure className={className}>
      <div className={`relative ${aspectClass} overflow-hidden bg-paper-deep`}>
        <Image
          src={src}
          alt={alt}
          fill
          loading="lazy"
          sizes={sizes}
          className="object-cover object-center"
        />
      </div>
      <figcaption className="mt-3 text-storefront-small text-ink-muted">
        {caption}
      </figcaption>
    </figure>
  )
}

export default async function OriginPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  return (
    <>
      <ReferencePageSchema path="/origin" countryCode={countryCode} />
      <EditorialTitleHeader
        title="The mountains are our home"
        image={photos.teaGardenAerial}
        mobileImage="/images/guirui/mobile/tea-garden-aerial.avif"
        imageAlt="Aerial view of terraced green tea rows and winding roads across the slopes of Fanjing Mountain"
        intro={
          <p>
            We grew up in a tea garden on {fanjingshan.name}, in Guizhou,
            southwest China. Our grandparents tended these trees, and so do we.
          </p>
        }
      />

      <EditorialSpread
        title="The tea trees were our playground"
        image={photos.handsAmongTea}
        mobileImage="/images/guirui/mobile/hands-among-tea.avif"
        imageAlt="A picker's hands gathering shoots among tea bushes and other native plants"
        imagePosition="left"
      >
        <p>
          We worked beside our grandparents all year round: feeding the soil,
          weeding, picking the fresh leaves, drying and roasting them. The
          garden always smelled of wet earth, young leaves and rain.
        </p>
        <p>
          It rains a great deal here, and the rain is what feeds the land and
          the trees.
        </p>
      </EditorialSpread>

      <EditorialSpread
        title="It takes a village to raise a tea farm"
        image={photos.harvestPickers}
        mobileImage="/images/guirui/mobile/harvest-tea-pickers.avif"
        imageAlt="Tea pickers gathering leaves among the rows in the Guirui garden"
        imagePosition="right"
      >
        <p>
          For twenty years, almost everyone in our village has picked and
          roasted tea with us, season after season. When we hire, we start with
          our neighbours.
        </p>
        <p>
          Our family is Tujia and Miao, like the village, and our year still
          turns with its festivals. We help fund them, so that everyone can
          come together to celebrate.
        </p>
      </EditorialSpread>

      <section
        aria-labelledby="three-hearts"
        className="border-b border-mist bg-paper-deep/55"
      >
        <div className="content-container flex flex-col gap-10 py-16 small:gap-14 small:py-24">
          <div className="grid items-center gap-8 small:grid-cols-12 small:gap-12">
            <div className="flex max-w-prose flex-col gap-4 small:col-span-5">
              <h2 id="three-hearts" className="editorial-heading">
                Made with three hearts
              </h2>
              <p className="text-storefront-body text-ink-muted">
                The second character of Guirui, <span lang="zh">蕊</span>, is the
                innermost heart of a flower. It is written with three hearts,{" "}
                <span lang="zh">心</span>. They are how we work.
              </p>
            </div>
            <div className="small:col-span-7">
              <div className="relative aspect-[36/19] w-full overflow-hidden">
                <Image
                  src={photos.threeHearts}
                  alt="Calligraphy breakdown of Guirui (贵蕊), showing how 蕊 is formed from the blossom radical 艹 above three hearts 心"
                  fill
                  loading="lazy"
                  sizes="(min-width: 1024px) 52vw, 100vw"
                  className="object-contain"
                />
              </div>
            </div>
          </div>
          <dl className="grid gap-8 small:grid-cols-3 small:gap-12">
            {THREE_HEARTS.map(({ name, chinese, text }) => (
              <div key={name} className="flex flex-col gap-3 border-t border-mist-strong pt-5">
                <dt className="flex items-baseline gap-3 font-serif text-storefront-card-lg text-ink">
                  {name}
                  <span lang="zh" className="text-storefront-small text-ink-muted">
                    {chinese}
                  </span>
                </dt>
                <dd className="text-storefront-body text-ink-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="garden" className="border-b border-mist bg-paper">
        <div className="content-container grid gap-6 py-14 small:grid-cols-12 small:gap-12 small:py-24">
          {/* Stacked, the columns dissolve so this reads heading, photo, text too. */}
          <div className="contents small:col-span-6 small:flex small:flex-col small:gap-6">
            <div className="order-1 flex flex-col gap-2.5">
              <h2 id="garden" className="editorial-heading">
                The craft begins with the tree
              </h2>
            </div>
            <p className="order-3 max-w-prose text-storefront-body text-ink-muted">
              The work we are proudest of happens in the garden, long before a
              leaf is picked.
            </p>
            <EditorialFacts rows={GARDEN_PRACTICES} className="order-4" />
          </div>
          <div className="contents small:col-span-6 small:flex small:flex-col small:gap-6">
            <CaptionedPhoto
              className="order-2"
              src={photos.teaGardenMist}
              alt="Terraced green tea rows growing alongside native evergreen pines and maples in mountain mist"
              caption="Tea rows among native forest in the mountain mist"
              aspectClass="aspect-[3/4]"
              sizes="(min-width: 1024px) 44vw, 100vw"
            />
          </div>
        </div>
      </section>

      <EditorialSpread
        title="Shaded and picked by hand"
        image={photos.harvestLeaves}
        imageAlt="A picker's hands holding freshly picked tea leaves"
        imageCaption="Fresh leaves, picked by hand"
        imagePosition="left"
        surface="paper-deep"
        gallery={
          <div className="grid grid-cols-2 gap-4 small:gap-6">
            {GARDEN_PHOTOS.map((photo) => (
              <CaptionedPhoto
                key={photo.src}
                {...photo}
                sizes="(min-width: 1024px) 21vw, 46vw"
              />
            ))}
          </div>
        }
      >
        <p>
          Before the spring harvest, we stretch shade netting over the tea rows
          to deepen the leaves&apos; colour and umami.
        </p>
        <p>
          We pick by hand in spring and summer, taking only what is needed and
          leaving the rest on the tree so each bush can recover.
        </p>
      </EditorialSpread>

      <EditorialSpread
        title="An island in the clouds"
        image={photos.caveOverlook}
        imageAlt="A temple-topped peak of Fanjing Mountain rising above the clouds, framed by a rock overhang"
        imagePosition="right"
        imageClassName="object-cover object-[38%_center]"
        gallery={
          <div
            role="group"
            aria-label="Photographs of Fanjing Mountain"
            className="grid grid-cols-2 gap-x-4 gap-y-6 small:gap-8"
          >
            {MOUNTAIN_PHOTOS.map((photo) => (
              <CaptionedPhoto key={photo.src} {...photo} sizes="46vw" />
            ))}
          </div>
        }
      >
        <p>
          {fanjingshan.name} ({fanjingshan.chineseName}) stands alone above the
          hills around it, wrapped in mist for much of the year. It has been a
          UNESCO Biosphere Reserve since {fanjingshan.biosphereYear} and a World
          Heritage Site since {fanjingshan.heritageYear}.
        </p>
        <p>
          Because the site is protected, the garden cannot simply be expanded.
          The size of each harvest is set by the mountain, which is why we make
          matcha in small batches.
        </p>
        <p>
          Its forests shelter plants and animals found in few other places,
          such as the Guizhou snub-nosed monkey, which lives nowhere else on
          earth. It is also a sacred Buddhist mountain. Pilgrims have climbed
          to its temples for centuries.
        </p>
      </EditorialSpread>

      <EditorialSpread
        title="Carrying it forward"
        image={photos.whiskInFoam}
        imageAlt="The tines of a bamboo whisk in bright green matcha foam"
        imagePosition="left"
      >
        <p>
          Whisked powdered tea was central to the tea culture of Song-dynasty
          China. In 1191 the monk Eisai carried tea seeds and the practice to
          Japan, which made matcha famous. Now it is loved all over the world.
        </p>
        <p>
          In 2015 we began shading our decades-old tea trees and milling their
          leaves into matcha. To us it wasn&apos;t something new. We are
          carrying an old tradition forward, in the garden we grew up in.
        </p>
      </EditorialSpread>

      <EditorialSpread
        title="The first clear morning"
        image={photos.redClouds}
        imageAlt="The twin peaks of the Red Clouds Golden Summit on Fanjing Mountain under a clear sky"
        imagePosition="right"
        surface="paper-deep"
      >
        <p>
          Once, after months of rain, the sky cleared. One of us stayed up all
          night spreading fresh leaves on the lawn, so that the
          sun could dry them when it rose.
        </p>
        <p>
          That was green tea, when we were young. Our matcha is steamed and
          dried another way, but its taste still brings that morning back.
        </p>
      </EditorialSpread>

      <section aria-labelledby="we-grow-it" className="bg-paper">
        <div className="content-container flex flex-col items-start gap-6 py-16 small:py-24">
          <h2 id="we-grow-it" className="display">
            Grown on our mountain,
            <br />
            by our family.
          </h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <LocalizedClientLink href="/#lineup" className="btn-ink">
              Shop the tea
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </>
  )
}
