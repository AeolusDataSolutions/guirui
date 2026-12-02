import Image from "next/image"

import { photos } from "@lib/brand"
import { wholesaleUrl } from "@lib/wholesale-url"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"

const stories = [
  {
    id: "home-origin",
    title: "Fanjing Mountain",
    label: "Origin",
    description: "Our family has tended the same tea garden inside this World Heritage Site for generations.",
    image: photos.teaGardenLandscape,
    alt: "Terraced green tea rows winding up a hillside toward the forested peaks of Fanjing Mountain",
    href: "/origin",
    action: "Read our origin story",
  },
  {
    id: "home-cafes",
    title: "For cafés",
    description: "We pack our matcha and hojicha in 1 kg bags for cafés. Ask us for a sample.",
    image: photos.latteSwirl,
    imageClassName: "object-[50%_25%]",
    alt: "Whisked matcha swirling down through milk in a glass",
    href: wholesaleUrl("/"),
    action: "Explore wholesale",
  },
  {
    id: "home-journal",
    title: "Journal",
    description: "Notes from our garden and stories of how people have prepared tea over the centuries.",
    image: photos.harvestLeaves,
    alt: "A picker's hands holding freshly picked tea leaves",
    href: "/journal",
    action: "Read the journal",
  },
]

export default function HomeStories() {
  return (
    <div className="content-container space-y-16 small:space-y-28">
      {stories.map(({ id, title, label, description, image, imageClassName, alt, href, action }, index) => (
        <section
          key={id}
          aria-labelledby={id}
          className="grid items-center gap-6 small:grid-cols-2"
        >
          <div className={`relative aspect-[4/3] bg-paper-deep ${index % 2 ? "small:order-last" : ""}`}>
            <Image
              src={image}
              alt={alt}
              fill
              sizes="(min-width: 1500px) 688px, (min-width: 1024px) 50vw, 100vw"
              className={clx("object-cover", imageClassName)}
            />
          </div>
          <div className="flex max-w-md flex-col items-start gap-3 small:mx-auto small:gap-4 small:px-6">
            {label && <p className="label-eyebrow">{label}</p>}
            <h2 id={id} className="editorial-heading">{title}</h2>
            <p className="text-ink-soft">{description}</p>
            <LocalizedClientLink
              href={href}
              className="text-storefront-small underline underline-offset-4 hover:text-matcha"
            >
              {action}
            </LocalizedClientLink>
          </div>
        </section>
      ))}
    </div>
  )
}
