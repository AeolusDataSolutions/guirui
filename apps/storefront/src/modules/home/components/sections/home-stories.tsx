import Image from "next/image"

import StoryPicture from "@modules/common/components/story-picture"
import { photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"

type HomeStory = {
  id: string
  title: string
  description: string
  image: string
  imagePosition: "left" | "right"
  imageAspect: "landscape" | "portrait"
  imageClassName?: string
  alt: string
  href: string
  action: string
}

const stories: HomeStory[] = [
  {
    id: "home-origin",
    title: "Fanjing Mountain",
    description:
      "Our family has tended the same tea garden inside this World Heritage Site for generations.",
    image: photos.teaGardenLandscape,
    imagePosition: "left",
    imageAspect: "landscape",
    alt: "Terraced green tea rows winding up a hillside toward the forested peaks of Fanjing Mountain",
    href: "/origin",
    action: "Read our origin story",
  },
  {
    id: "home-brew",
    title: "Make it at home",
    description:
      "Three steps and about a minute — whether you whisk it straight or pour it over cold milk.",
    image: photos.latteSwirl,
    imagePosition: "right",
    imageAspect: "portrait",
    imageClassName: "object-[50%_35%]",
    alt: "Whisked matcha swirling down through milk in a glass",
    href: "/brew",
    action: "Learn how to brew",
  },
  {
    id: "home-journal",
    title: "Journal",
    description:
      "Notes from our garden and stories of how people have prepared tea over the centuries.",
    image: photos.harvestLeaves,
    imagePosition: "left",
    imageAspect: "landscape",
    alt: "A picker's hands holding freshly picked tea leaves",
    href: "/journal",
    action: "Read the journal",
  },
]

export default function HomeStories() {
  return (
    <div>
      {stories.map(
        ({
          id,
          title,
          description,
          image,
          imagePosition,
          imageAspect,
          imageClassName,
          alt,
          href,
          action,
        }) => {
          const left = imagePosition === "left"
          const textColumn = left
            ? "small:col-span-5 small:col-start-8"
            : "small:col-span-5 small:col-start-2"
          const mediaColumn = left
            ? "small:col-span-6 small:col-start-1"
            : "small:col-span-5 small:col-start-8"
          const sizes =
            imageAspect === "portrait"
              ? "(min-width: 1500px) 570px, (min-width: 1024px) 42vw, 100vw"
              : "(min-width: 1500px) 688px, (min-width: 1024px) 50vw, 100vw"

          return (
            <section
              key={id}
              aria-labelledby={id}
              className="content-container grid gap-5 py-10 small:grid-cols-12 small:grid-rows-[1fr_auto_auto_1fr] small:gap-x-6 small:gap-y-0 small:py-16"
            >
              <h2
                id={id}
                className={clx(
                  "editorial-heading max-w-[400px] text-storefront-mobile-heading small:row-start-2 small:text-storefront-section",
                  textColumn
                )}
              >
                {title}
              </h2>
              <div
                className={clx(
                  "relative w-full overflow-hidden bg-paper-deep small:row-span-full small:self-center",
                  imageAspect === "portrait" ? "aspect-[4/5]" : "aspect-[4/3]",
                  mediaColumn
                )}
              >
                <StoryPicture>
                  {image === photos.teaGardenLandscape && (
                    <source
                      type="image/avif"
                      media="(max-width: 767px)"
                      srcSet="/images/guirui/tea-garden-landscape-card.avif"
                    />
                  )}
                  <Image
                    src={image}
                    alt={alt}
                    fill
                    loading="lazy"
                    fetchPriority="low"
                    sizes={sizes}
                    className={clx("object-cover", imageClassName)}
                  />
                </StoryPicture>
              </div>
              <div
                className={clx(
                  "flex max-w-[400px] flex-col items-start gap-4 text-storefront-body text-ink-soft small:row-start-3 small:pt-3",
                  textColumn
                )}
              >
                <p>{description}</p>
                <LocalizedClientLink
                  href={href}
                  className="text-storefront-small text-ink underline underline-offset-4 hover:text-matcha"
                >
                  {action}
                </LocalizedClientLink>
              </div>
            </section>
          )
        }
      )}
    </div>
  )
}
