import { family, isFamilyPageReady } from "./family.ts"
import { wholesaleUrl } from "./wholesale-url.ts"

export const shopNav = [
  { label: "Matcha", href: "/products/ceremonial-matcha" },
  { label: "Hojicha", href: "/products/roasted-hojicha" },
  { label: "Teaware", href: "/products/ritual-preparation-set" },
]

export const primaryNav = [
  { label: "Shop", href: "/#lineup" },
  ...shopNav,
  { label: "Brew", href: "/brew" },
  { label: "Origin", href: "/origin" },
  { label: "Cafés", href: wholesaleUrl("/") },
]

export const learnNav = [
  { label: "Origin: Fanjing Mountain", href: "/origin" },
  // The family page links appear only once the family's content is filled in.
  ...(isFamilyPageReady(family)
    ? [{ label: "Meet the family", href: "/family" }]
    : []),
  { label: "How to brew", href: "/brew" },
  { label: "Journal", href: "/journal" },
]

/** Help and policy links, shown in the footer's Help column. */
export const helpNav = [
  { label: "Contact", href: "/contact" },
  { label: "FAQ", href: "/faq" },
  { label: "Shipping", href: "/policies/shipping" },
  { label: "Returns", href: "/policies/returns" },
  { label: "Privacy", href: "/policies/privacy" },
  { label: "Terms", href: "/policies/terms" },
]
