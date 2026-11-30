import Image from "next/image"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

const categories = [
  {
    title: "Matcha",
    href: "/products/ceremonial-matcha",
    image: "/images/brew/method-usucha.webp",
    alt: "An illustrated bowl of whisked green matcha",
    action: "Shop now",
  },
  {
    title: "Hojicha",
    href: "/products/roasted-hojicha",
    image: "/images/brew/method-hojicha-latte.webp",
    alt: "An illustrated cup of hojicha latte beside a bowl of roasted tea",
    action: "Shop now",
  },
  {
    title: "Teaware",
    href: "/store#teaware",
    image: "/images/brew/tools.webp",
    alt: "An illustrated whisk, bowl and tea tools on a wooden table",
    action: "Shop now",
  },
  {
    title: "Brew guides",
    href: "/brew",
    image: "/images/brew/hero-brew.webp",
    alt: "An illustration of tea being prepared in a mountain pavilion",
    action: "Read",
  },
]

export default function CategoryTiles() {
  return (
    <section aria-label="Shop and brew" className="content-container">
      <ul className="grid grid-cols-2 gap-4 small:grid-cols-4 small:gap-6">
        {categories.map(({ title, href, image, alt, action }) => (
          <li key={href}>
            <LocalizedClientLink
              href={href}
              aria-label={action === "Read" ? "Read brew guides" : `Shop now for ${title}`}
              className="group relative flex aspect-[4/5] items-start bg-paper-deep"
            >
              <Image
                src={image}
                alt={alt}
                fill
                sizes="(min-width: 1500px) 332px, (min-width: 1024px) 25vw, 50vw"
                className="object-cover"
              />
              <div className="relative m-2 flex flex-col gap-1 bg-paper-deep px-3 py-2 xsmall:m-3 small:px-4 small:py-3">
                <span className="editorial-heading text-storefront-card-lg xsmall:text-storefront-mobile-heading">
                  {title}
                </span>
                <span className="text-storefront-small underline underline-offset-4 group-hover:text-matcha">
                  {action}
                </span>
              </div>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
