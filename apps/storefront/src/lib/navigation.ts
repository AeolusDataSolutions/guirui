import { family, isFamilyPageReady } from "@lib/family"

/** Primary site navigation, shared by the desktop nav, mobile menu and footer. */
export const primaryNav = [
  { label: "Shop", href: "/store" },
  { label: "Find your matcha", href: "/find-your-matcha" },
  { label: "Origin", href: "/origin" },
  { label: "Brew", href: "/brew" },
  { label: "For cafés", href: "/cafes" },
]

export const shopNav = [
  { label: "The Ladder: 01–05 Matcha", href: "/categories/matcha" },
  { label: "06 Ember Hojicha", href: "/products/06-ember-hojicha" },
  { label: "The Fanjingshan Flight", href: "/products/fanjingshan-flight" },
  { label: "Ritual Starter", href: "/products/ritual-starter" },
  { label: "Tin + Refill", href: "/products/tin-and-refill" },
  { label: "Whisk & Bowl Set", href: "/products/whisk-and-bowl-set" },
]

export const learnNav = [
  { label: "Origin: Fanjing Mountain", href: "/origin" },
  { label: "Our garden & how it's made", href: "/quality" },
  // The family page links appear only once the family's content is filled in.
  ...(isFamilyPageReady(family)
    ? [{ label: "Meet the family", href: "/family" }]
    : []),
  { label: "How to brew", href: "/brew" },
  { label: "Journal", href: "/journal" },
  { label: "For cafés", href: "/cafes" },
]
