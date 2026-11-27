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
      image: "/images/products/flight-box-1.webp",
      title: "The Fanjingshan Flight",
      href: "/products/fanjingshan-flight",
    },
    sections: [
      {
        title: "The Mountain Ladder",
        subColumns: [
          [
            { label: "01 Mist Matcha", href: "/products/01-mist-matcha" },
            { label: "02 Dew Matcha", href: "/products/02-dew-matcha" },
            { label: "03 Grove Matcha", href: "/products/03-grove-matcha" },
          ],
          [
            { label: "04 Ridge Matcha", href: "/products/04-ridge-matcha" },
            { label: "05 Summit Matcha", href: "/products/05-summit-matcha" },
            { label: "06 Ember Hojicha", href: "/products/06-ember-hojicha" },
          ],
        ],
      },
      {
        title: "By Format",
        subColumns: [
          [
            { label: "The Ritual Starter Kit", href: "/products/ritual-starter" },
            { label: "Whisk & Bowl Set", href: "/products/whisk-and-bowl-set" },
            { label: "The Fanjingshan Flight", href: "/products/fanjingshan-flight" },
          ],
          [
            { label: "30g Ceremonial Tins", href: "/store" },
            { label: "100g Refill Pouches", href: "/store" },
            { label: "View All Products →", href: "/store" },
          ],
        ],
      },
    ],
  },
  {
    id: "find-your-matcha",
    label: "Find your matcha",
    href: "/find-your-matcha",
    featuredCard: {
      image: "/images/products/whisk-and-bowl-1.webp",
      title: "Taste Profile Matcher",
      href: "/find-your-matcha",
    },
    sections: [
      {
        title: "By Preparation",
        subColumns: [
          [
            { label: "For Iced & Hot Lattes", href: "/products/01-mist-matcha" },
            { label: "For Pure Water (Usucha)", href: "/products/03-grove-matcha" },
          ],
          [
            { label: "For Intense Umami (Koicha)", href: "/products/05-summit-matcha" },
            { label: "For Evening (Hojicha)", href: "/products/06-ember-hojicha" },
          ],
        ],
      },
      {
        title: "Guides & Samplers",
        subColumns: [
          [
            { label: "Take The Matcha Quiz", href: "/find-your-matcha" },
            { label: "Order The Tasting Flight", href: "/products/fanjingshan-flight" },
            { label: "Taste Profile Matrix", href: "/store" },
          ],
          [
            { label: "The First Bowl Guide", href: "/brew#first-bowl" },
            { label: "Ceremonial Teaware Set", href: "/products/whisk-and-bowl-set" },
            { label: "Chawan & Chasen Care", href: "/brew/tools#care" },
          ],
        ],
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
      image: "/images/products/ritual-starter-1.webp",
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
            { label: "The Chawan (Matcha Bowl)", href: "/products/whisk-and-bowl-set" },
            { label: "Sifting Technique", href: "/brew/tools#sieve" },
          ],
          [
            { label: "Whisk & Bowl Set", href: "/products/whisk-and-bowl-set" },
            { label: "The Ritual Starter Kit", href: "/products/ritual-starter" },
            { label: "Bamboo Scoop (Chashaku)", href: "/brew/tools#chashaku" },
          ],
        ],
      },
    ],
  },
  {
    id: "cafes",
    label: "For cafés",
    href: "/cafes",
    featuredCard: {
      image: "/images/products/06-ember-hojicha-tin-2.webp",
      title: "Specialty Coffee & Bars",
      href: "/cafes",
    },
    sections: [
      {
        title: "Wholesale Program",
        subColumns: [
          [
            { label: "Bulk Barista Bags (1kg)", href: wholesaleUrl("/store") },
            { label: "Wholesale Sample Flight", href: "/cafes" },
          ],
          [
            { label: "Custom Drink Formulation", href: "/cafes" },
            { label: "Volume Pricing Tiers", href: wholesaleUrl("/") },
          ],
        ],
      },
      {
        title: "Barista & Inquiries",
        subColumns: [
          [
            { label: "Staff Calibration & Training", href: "/cafes" },
            { label: "Commercial Teaware Supply", href: "/cafes" },
            { label: "Barista Workflow Guides", href: "/cafes" },
          ],
          [
            { label: "Open Wholesale Account", href: wholesaleUrl("/apply") },
            { label: "Request Cupping Call", href: "/cafes" },
            { label: "Contact Origin Team", href: "/cafes" },
          ],
        ],
      },
    ],
  },
]
