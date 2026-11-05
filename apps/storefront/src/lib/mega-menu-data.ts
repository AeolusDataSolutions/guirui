export type MegaMenuLink = {
  label: string
  href: string
  description?: string
  badge?: string
}

export type MegaMenuColumn = {
  title: string
  links: MegaMenuLink[]
}

export type MegaMenuFeaturedCard = {
  image: string
  badge?: string
  title: string
  subtitle: string
  href: string
}

export type MegaMenuItem = {
  id: string
  label: string
  href: string
  featuredCard: MegaMenuFeaturedCard
  columns: MegaMenuColumn[]
}

export const megaMenuItems: MegaMenuItem[] = [
  {
    id: "shop",
    label: "Shop",
    href: "/store",
    featuredCard: {
      image: "/images/products/flight-box-1.webp",
      badge: "Bestseller",
      title: "The Fanjingshan Flight",
      subtitle: "Taste all six grades · 6 × 20g pouches · Full price credited to your next order",
      href: "/products/fanjingshan-flight",
    },
    columns: [
      {
        title: "The Mountain Ladder",
        links: [
          {
            label: "01 Mist Matcha",
            href: "/products/01-mist-matcha",
            description: "Latte & kitchen grade · Bold, brisk finish",
          },
          {
            label: "02 Dew Matcha",
            href: "/products/02-dew-matcha",
            description: "Premium latte & first bowl · Fresh greens & gentle umami",
          },
          {
            label: "03 Grove Matcha",
            href: "/products/03-grove-matcha",
            description: "Daily ceremonial · Steamed edamame & sweet cream",
          },
          {
            label: "04 Ridge Matcha",
            href: "/products/04-ridge-matcha",
            description: "Premium ceremonial · Sweet pea & velvet texture",
          },
          {
            label: "05 Summit Matcha",
            href: "/products/05-summit-matcha",
            description: "Reserve ceremonial · Concentrated umami & rare harvest",
          },
          {
            label: "06 Ember Hojicha",
            href: "/products/06-ember-hojicha",
            description: "Slow-roasted green tea · Toasted caramel & low caffeine",
          },
        ],
      },
      {
        title: "Sets & Teaware",
        links: [
          {
            label: "The Ritual Starter Kit",
            href: "/products/ritual-starter",
            description: "Ceremonial tin, stoneware chawan, bamboo whisk & scoop",
            badge: "Gift Choice",
          },
          {
            label: "Whisk & Bowl Set",
            href: "/products/whisk-and-bowl-set",
            description: "Hand-thrown speckled stoneware & 100-prong bamboo chasen",
          },
          {
            label: "The Fanjingshan Flight",
            href: "/products/fanjingshan-flight",
            description: "Complete 6-grade cupping flight",
          },
          {
            label: "Ceremonial Teaware",
            href: "/store",
            description: "Curved bamboo scoops, whisk holders & stoneware bowls",
          },
        ],
      },
      {
        title: "Explore by Format",
        links: [
          {
            label: "30g Ceremonial Tins",
            href: "/store",
            description: "Airtight sealed freshness (~15 bowls)",
          },
          {
            label: "100g Refill Pouches",
            href: "/store",
            description: "Resealable barrier pouches · Save 25% per gram",
          },
          {
            label: "View All Products →",
            href: "/store",
            description: "Browse the entire single-origin collection",
          },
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
      badge: "Interactive",
      title: "Taste Profile Matcher",
      subtitle: "Answer 3 simple questions to discover your ideal umami, sweetness, and ritual",
      href: "/find-your-matcha",
    },
    columns: [
      {
        title: "By Preparation Style",
        links: [
          {
            label: "For Iced & Hot Lattes",
            href: "/products/01-mist-matcha",
            description: "Robust body with structured finish (01 Mist & 02 Dew)",
          },
          {
            label: "For Pure Water (Usucha)",
            href: "/products/03-grove-matcha",
            description: "Silky, balanced daily bowl with microfoam (03 Grove & 04 Ridge)",
          },
          {
            label: "For Intense Umami (Koicha)",
            href: "/products/05-summit-matcha",
            description: "Sweet, concentrated thick ceremonial paste (04 Ridge & 05 Summit)",
          },
          {
            label: "For Evening Relaxation",
            href: "/products/06-ember-hojicha",
            description: "Toasty caramel roasted green tea with minimal caffeine (06 Ember)",
          },
        ],
      },
      {
        title: "Samplers & Guides",
        links: [
          {
            label: "Take the Matcha Quiz",
            href: "/find-your-matcha",
            description: "Pinpoint your perfect grade in 60 seconds",
            badge: "Quiz",
          },
          {
            label: "Order The Tasting Flight",
            href: "/products/fanjingshan-flight",
            description: "Compare all six grades side-by-side at home",
          },
          {
            label: "Interactive Taste Matrix",
            href: "/store",
            description: "Inspect umami, sweetness, astringency & body charts",
          },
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
      badge: "Heritage",
      title: "Mount Fanjingshan",
      subtitle: "UNESCO World Heritage Site · 2,570m altitude single-origin tea plateau",
      href: "/origin",
    },
    columns: [
      {
        title: "Terroir & Cultivation",
        links: [
          {
            label: "The Mountain Terroir",
            href: "/origin",
            description: "Perpetual cloud cover, mineral mist & untouched forest biosphere",
          },
          {
            label: "First Spring Harvest",
            href: "/origin",
            description: "Hand-plucked tender single-bud spring leaves",
          },
          {
            label: "Traditional Stone-Grinding",
            href: "/origin",
            description: "Slow micro-milled to sub-10 micron silk powder",
          },
        ],
      },
      {
        title: "Purity & Transparency",
        links: [
          {
            label: "Quality & Lab Reports",
            href: "/quality",
            description: "Third-party tested for heavy metals, pesticides & radiation",
            badge: "Verified",
          },
          {
            label: "Clean Farming Principles",
            href: "/quality",
            description: "Zero synthetic fertilizers or artificial coloring",
          },
          {
            label: "The Guirui Journal",
            href: "/journal",
            description: "Field dispatches, harvest diaries & tea philosophy",
          },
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
      badge: "Ritual Guide",
      title: "The Art of the Bowl",
      subtitle: "Master water temperature, sift density, and the 'W' whisking technique",
      href: "/brew",
    },
    columns: [
      {
        title: "Preparation Methods",
        links: [
          {
            label: "Usucha (Thin Matcha)",
            href: "/brew",
            description: "2g matcha, 70ml 80°C water · Vigorous 'W' whisking for microfoam",
          },
          {
            label: "Koicha (Thick Matcha)",
            href: "/brew",
            description: "4g matcha, 35ml 70°C water · Gentle rhythmic kneading",
          },
          {
            label: "Matcha Latte (Hot & Iced)",
            href: "/brew",
            description: "2g matcha, 30ml water concentrate, 180ml milk of choice",
          },
          {
            label: "Cold Brew Matcha",
            href: "/brew",
            description: "Shaken over iced spring water for brisk, crisp energy",
          },
          {
            label: "Hojicha Latte",
            href: "/brew",
            description: "Roasted tea powder whisked with warm textured milk",
          },
        ],
      },
      {
        title: "Tools & Technique",
        links: [
          {
            label: "The Chasen (Bamboo Whisk)",
            href: "/brew",
            description: "100-prong maintenance, blooming, and shaping on a kusenaoshi",
          },
          {
            label: "The Chawan (Matcha Bowl)",
            href: "/products/whisk-and-bowl-set",
            description: "Flat-bottom stoneware geometry designed for optimal froth",
          },
          {
            label: "Why Sifting Matters",
            href: "/brew",
            description: "Eliminating electrostatic clumps for silky, uniform texture",
          },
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
      badge: "Wholesale",
      title: "Specialty Coffee & Bars",
      subtitle: "Single-origin grade reliability, barista workflows & wholesale pricing",
      href: "/cafes",
    },
    columns: [
      {
        title: "Wholesale Program",
        links: [
          {
            label: "Bulk Barista Bags (1kg)",
            href: "/cafes",
            description: "Engineered for high-volume drink consistency & vibrant green color",
          },
          {
            label: "Wholesale Sample Flight",
            href: "/cafes",
            description: "Request a complimentary cupping flight for your beverage team",
            badge: "Samples",
          },
          {
            label: "Custom Drink Formulation",
            href: "/cafes",
            description: "Dosing ratios calibrated for oat milk, syrups & iced builds",
          },
        ],
      },
      {
        title: "Barista Support",
        links: [
          {
            label: "Staff Training & Workflows",
            href: "/cafes",
            description: "Barista training on dosing speed, pre-batching & steaming",
          },
          {
            label: "Commercial Teaware Supply",
            href: "/cafes",
            description: "Durable stoneware bowls, whisks & electric milk frothers",
          },
          {
            label: "Inquire & Open Account",
            href: "/cafes",
            description: "Direct partnership with our mountain origin team",
          },
        ],
      },
    ],
  },
]
