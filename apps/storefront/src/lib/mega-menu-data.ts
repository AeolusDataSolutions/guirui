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
  subtitle?: string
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
      title: "The Fanjingshan Flight",
      subtitle: "Taste all 6 grades · 6 × 20g pouches",
      href: "/products/fanjingshan-flight",
    },
    columns: [
      {
        title: "The Mountain Ladder",
        links: [
          {
            label: "01 Mist Matcha",
            href: "/products/01-mist-matcha",
            description: "Latte & kitchen grade",
          },
          {
            label: "02 Dew Matcha",
            href: "/products/02-dew-matcha",
            description: "Premium latte & first bowl",
          },
          {
            label: "03 Grove Matcha",
            href: "/products/03-grove-matcha",
            description: "Daily ceremonial usucha",
          },
        ],
      },
      {
        title: "Ceremonial & Hojicha",
        links: [
          {
            label: "04 Ridge Matcha",
            href: "/products/04-ridge-matcha",
            description: "Premium ceremonial harvest",
          },
          {
            label: "05 Summit Matcha",
            href: "/products/05-summit-matcha",
            description: "Reserve single-bud harvest",
          },
          {
            label: "06 Ember Hojicha",
            href: "/products/06-ember-hojicha",
            description: "Slow-roasted green tea",
          },
        ],
      },
      {
        title: "Sets & Teaware",
        links: [
          {
            label: "The Ritual Starter Kit",
            href: "/products/ritual-starter",
            description: "Complete ceremonial kit",
          },
          {
            label: "Whisk & Bowl Set",
            href: "/products/whisk-and-bowl-set",
            description: "Stoneware chawan & bamboo chasen",
          },
          {
            label: "The Fanjingshan Flight",
            href: "/products/fanjingshan-flight",
            description: "6-grade cupping flight",
          },
        ],
      },
      {
        title: "By Format",
        links: [
          {
            label: "30g Ceremonial Tins",
            href: "/store",
            description: "Airtight sealed freshness",
          },
          {
            label: "100g Refill Pouches",
            href: "/store",
            description: "Save 25% per gram",
          },
          {
            label: "View All Products →",
            href: "/store",
            description: "Browse the catalog",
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
      title: "Taste Profile Matcher",
      subtitle: "Find your grade in 60 seconds",
      href: "/find-your-matcha",
    },
    columns: [
      {
        title: "By Preparation Style",
        links: [
          {
            label: "For Iced & Hot Lattes",
            href: "/products/01-mist-matcha",
            description: "Robust body that cuts through milk",
          },
          {
            label: "For Pure Water (Usucha)",
            href: "/products/03-grove-matcha",
            description: "Silky, balanced daily bowl with microfoam",
          },
          {
            label: "For Intense Umami (Koicha)",
            href: "/products/05-summit-matcha",
            description: "Sweet, concentrated thick ceremonial paste",
          },
          {
            label: "For Evening Relaxation",
            href: "/products/06-ember-hojicha",
            description: "Toasty caramel tea with minimal caffeine",
          },
        ],
      },
      {
        title: "Samplers & Guides",
        links: [
          {
            label: "Take the Matcha Quiz",
            href: "/find-your-matcha",
            description: "3 simple questions to pinpoint your grade",
          },
          {
            label: "Order The Tasting Flight",
            href: "/products/fanjingshan-flight",
            description: "Compare all 6 grades at home",
          },
          {
            label: "Interactive Taste Matrix",
            href: "/store",
            description: "Inspect umami, sweetness & body charts",
          },
        ],
      },
      {
        title: "Starting the Ritual",
        links: [
          {
            label: "The First Bowl Guide",
            href: "/brew",
            description: "Water ratio and sifting basics",
          },
          {
            label: "Ceremonial Teaware Set",
            href: "/products/whisk-and-bowl-set",
            description: "Hand-thrown stoneware bowl & bamboo chasen",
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
      title: "Mount Fanjingshan",
      subtitle: "UNESCO World Heritage Site · 2,570m",
      href: "/origin",
    },
    columns: [
      {
        title: "Terroir & Cultivation",
        links: [
          {
            label: "The Mountain Plateau",
            href: "/origin",
            description: "Untouched forest biosphere and pure springs",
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
        title: "Purity & Testing",
        links: [
          {
            label: "Quality & Lab Reports",
            href: "/quality",
            description: "Batch-tested for heavy metals and pesticides",
          },
          {
            label: "Clean Farming Principles",
            href: "/quality",
            description: "Zero synthetic fertilizers or artificial coloring",
          },
        ],
      },
      {
        title: "Stories & Journal",
        links: [
          {
            label: "The Guirui Journal",
            href: "/journal",
            description: "Field dispatches, harvest diaries & philosophy",
          },
          {
            label: "UNESCO Heritage Context",
            href: "/origin",
            description: "Why high-elevation shade produces rich umami",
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
      title: "The Art of the Bowl",
      subtitle: "Ratios, temperatures & whisking",
      href: "/brew",
    },
    columns: [
      {
        title: "Preparation Methods",
        links: [
          {
            label: "Usucha (Thin Matcha)",
            href: "/brew",
            description: "2g matcha, 70ml 80°C water · 'W' whisking",
          },
          {
            label: "Koicha (Thick Matcha)",
            href: "/brew",
            description: "4g matcha, 35ml 70°C water · Gentle kneading",
          },
          {
            label: "Matcha Latte (Hot & Iced)",
            href: "/brew",
            description: "2g matcha, 30ml water concentrate, 180ml milk",
          },
          {
            label: "Cold Brew Matcha",
            href: "/brew",
            description: "Shaken over iced spring water",
          },
          {
            label: "Hojicha Latte",
            href: "/brew",
            description: "Roasted tea powder with warm microfoam",
          },
        ],
      },
      {
        title: "Tools & Technique",
        links: [
          {
            label: "The Chasen (Bamboo Whisk)",
            href: "/brew",
            description: "100-prong maintenance and shaping",
          },
          {
            label: "The Chawan (Matcha Bowl)",
            href: "/products/whisk-and-bowl-set",
            description: "Flat-bottom geometry for dense microfoam",
          },
          {
            label: "Why Sifting Matters",
            href: "/brew",
            description: "Eliminating clumps for uniform silk froth",
          },
        ],
      },
      {
        title: "Teaware Collection",
        links: [
          {
            label: "Whisk & Bowl Set",
            href: "/products/whisk-and-bowl-set",
            description: "Stoneware chawan & 100-prong whisk",
          },
          {
            label: "The Ritual Starter Kit",
            href: "/products/ritual-starter",
            description: "Ceremonial tin with full teaware set",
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
      title: "Specialty Coffee & Bars",
      subtitle: "Wholesale program & barista support",
      href: "/cafes",
    },
    columns: [
      {
        title: "Wholesale Program",
        links: [
          {
            label: "Bulk Barista Bags (1kg)",
            href: "/cafes",
            description: "High-volume consistency & vivid emerald green",
          },
          {
            label: "Wholesale Sample Flight",
            href: "/cafes",
            description: "Complimentary cupping flight for beverage teams",
          },
          {
            label: "Custom Drink Formulation",
            href: "/cafes",
            description: "Ratios calibrated for oat milk and cold brew",
          },
        ],
      },
      {
        title: "Barista Support",
        links: [
          {
            label: "Staff Calibration & Training",
            href: "/cafes",
            description: "Dosing speed, pre-batching & steam workflows",
          },
          {
            label: "Commercial Teaware Supply",
            href: "/cafes",
            description: "Durable stoneware bowls & commercial whisks",
          },
        ],
      },
      {
        title: "Partnership Inquiries",
        links: [
          {
            label: "Open Wholesale Account",
            href: "/cafes",
            description: "Direct relationship with our origin team",
          },
          {
            label: "Request Cupping Call",
            href: "/cafes",
            description: "Schedule taste consultation with our tea master",
          },
        ],
      },
    ],
  },
]
