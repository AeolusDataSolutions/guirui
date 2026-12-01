import { photos } from "./brand.ts"
import { shopNav } from "./navigation.ts"
import { wholesaleUrl } from "./wholesale-url.ts"

export type MegaMenuLink = {
  label: string
  href: string
}

export type MegaMenuSection = {
  title: string
  subColumns: MegaMenuLink[][]
}

export type MegaMenuFeaturedCard = {
  image: string
  title: string
  href: string
}

export type MegaMenuItem = {
  id: string
  label: string
  href: string
  featuredCard: MegaMenuFeaturedCard
  sections: MegaMenuSection[]
}

export const megaMenuItems: MegaMenuItem[] = [
  {
    id: "shop",
    label: "Shop",
    href: "/store",
    featuredCard: {
      image: photos.whisking,
      title: "Ceremonial Matcha",
      href: "/products/ceremonial-matcha",
    },
    sections: [
      { title: "Shop the lineup", subColumns: [shopNav] },
      {
        title: "Teaware",
        subColumns: [[
          { label: "Ritual Preparation Set", href: "/products/ritual-preparation-set" },
          { label: "Bamboo Whisk", href: "/products/bamboo-whisk" },
        ]],
      },
    ],
  },
  {
    id: "origin",
    label: "Origin",
    href: "/origin",
    featuredCard: {
      image: "/images/fanjingshan/red-clouds-golden-summit.webp",
      title: "Mount Fanjingshan",
      href: "/origin",
    },
    sections: [
      {
        title: "Terroir & Cultivation",
        subColumns: [
          [
            { label: "The Mountain Plateau", href: "/origin" },
            { label: "First Spring Harvest", href: "/origin" },
          ],
          [
            { label: "Shaded & Hand-Picked", href: "/origin" },
            { label: "2,570m Biosphere", href: "/origin" },
          ],
        ],
      },
      {
        title: "Standards & Journal",
        subColumns: [
          [
            { label: "Quality & Lab Reports", href: "/quality" },
            { label: "Clean Farming Principles", href: "/quality" },
            { label: "Heavy Metal Batch Tests", href: "/quality" },
          ],
          [
            { label: "The Guirui Journal", href: "/journal" },
            { label: "UNESCO Heritage Context", href: "/origin" },
            { label: "Harvest Dispatches", href: "/journal" },
          ],
        ],
      },
    ],
  },
  {
    id: "brew",
    label: "Brew",
    href: "/brew",
    featuredCard: {
      image: photos.sifting,
      title: "The Art of the Bowl",
      href: "/brew",
    },
    sections: [
      {
        title: "Preparation Methods",
        subColumns: [
          [
            { label: "Usucha (Thin Matcha)", href: "/brew/usucha" },
            { label: "Koicha (Thick Matcha)", href: "/brew/koicha" },
            { label: "Matcha Latte (Hot & Iced)", href: "/brew/matcha-latte" },
          ],
          [
            { label: "Cold Brew Matcha", href: "/brew" },
            { label: "Hojicha Latte", href: "/brew/hojicha-latte" },
            { label: "Sweetened Matcha", href: "/brew" },
          ],
        ],
      },
      {
        title: "Tools & Teaware",
        subColumns: [
          [
            { label: "The Chasen (Bamboo Whisk)", href: "/brew/tools#chasen" },
            { label: "The Chawan (Matcha Bowl)", href: "/brew/tools#chawan" },
            { label: "Sifting Technique", href: "/brew/tools#sieve" },
            { label: "Bamboo Whisk Care", href: "/brew/tools#care" },
          ],
          [
            { label: "Ritual Preparation Set", href: "/products/ritual-preparation-set" },
            { label: "Bamboo Whisk", href: "/products/bamboo-whisk" },
            { label: "Bamboo Scoop (Chashaku)", href: "/brew/tools#chashaku" },
          ],
        ],
      },
    ],
  },
  {
    id: "cafes",
    label: "For cafés",
    href: wholesaleUrl("/"),
    featuredCard: {
      image: photos.icedLatte,
      title: "Specialty Coffee & Bars",
      href: wholesaleUrl("/"),
    },
    sections: [
      {
        title: "Wholesale Program",
        subColumns: [
          [
            { label: "Wholesale teas (1 kg)", href: wholesaleUrl("/store") },
            { label: "Request samples", href: "/cafes/samples" },
          ],
          [
            { label: "Wholesale site", href: wholesaleUrl("/") },
          ],
        ],
      },
      {
        title: "Barista & Inquiries",
        subColumns: [
          [
            { label: "Staff Calibration & Training", href: wholesaleUrl("/") },
            { label: "Commercial Teaware Supply", href: wholesaleUrl("/") },
            { label: "Barista Workflow Guides", href: wholesaleUrl("/") },
          ],
          [
            { label: "Open Wholesale Account", href: wholesaleUrl("/apply") },
            { label: "Request a cupping call", href: "/cafes/samples" },
            { label: "Contact the team", href: "/cafes/samples" },
          ],
        ],
      },
    ],
  },
]
