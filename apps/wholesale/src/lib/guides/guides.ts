export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[] }
  | { type: "callout"; title: string; text: string }
  | { type: "table"; caption?: string; headers: string[]; rows: string[][] }
  | { type: "cta"; href: string; label: string }

export type GuideFaq = {
  q: string
  a: string
}

export type WholesaleGuide = {
  slug: string
  title: string
  dek: string
  metaDescription: string
  /** YYYY-MM-DD */
  publishedAt: string
  readMinutes: number
  hero: { src: string; alt: string }
  blocks: GuideBlock[]
  faq: GuideFaq[]
}

export const WHOLESALE_GUIDES: readonly WholesaleGuide[] = [
  {
    slug: "bulk-matcha-buying-guide-cafes",
    title: "Bulk matcha buying guide for cafés, bakeries and tea bars",
    dek: "What to evaluate before ordering 1 kg bags: harvest season, particle size, sample testing in your milk, and freshness planning.",
    metaDescription:
      "A practical bulk matcha buying guide for US and Canadian cafés: evaluate harvest season, micron size, 1 kg bag freshness, and free sample testing.",
    publishedAt: "2026-12-02",
    readMinutes: 5,
    hero: {
      src: "/images/guides/bulk-matcha-buying-guide-cafes.webp",
      alt: "Song-style painting of mist-wrapped terraced tea gardens below Fanjing Mountain with woven baskets of spring tea leaves",
    },
    blocks: [
      {
        type: "callout",
        title: "What matters most for a café menu",
        text: "Skip generic 'ceremonial AAA' labels when buying 1 kg wholesale matcha. Ask for harvest season, particle size in microns, single-origin clarity, and test every grade side by side in the actual oat, dairy, or iced milk your bar pours.",
      },
      {
        type: "p",
        text: "A matcha that shines in hot water can taste too mild behind 200 ml of sweet oat milk, while an overly harsh summer powder leaves an astringent finish customers try to mask with syrup. Buying direct from the grower lets you match grade specs directly to each drink on your menu.",
      },
      {
        type: "h2",
        text: "Four questions before committing to a supplier",
      },
      {
        type: "table",
        caption: "Wholesale matcha evaluation checklist",
        headers: ["Criterion", "What to check", "Why it matters on bar"],
        rows: [
          ["Harvest timing", "First harvest vs. first/second harvest", "First harvest brings creaminess; brisker harvests cut heavy milk cleanly"],
          ["Particle size", "5–15 µm vs. 15–25 µm", "Finer powder suspends longer in iced drinks without grit"],
          ["Pack size", "1 kg nitrogen-flushed or foil-sealed bags", "Lets you open one active bar bag at a time within a few weeks"],
          ["Sample tasting", "6 × 20 g test flight before 1 kg orders", "Lets baristas test hot, iced, and straight bowls in-house"],
        ],
      },
      {
        type: "p",
        text: "Approved Guirui wholesale accounts can order one free 6 × 20 g sample box (paying shipping) to taste all five matcha grades and our roasted hojicha side by side before choosing 1 kg bags.",
      },
      { type: "cta", href: "/apply", label: "Apply for a wholesale account" },
    ],
    faq: [
      {
        q: "How many cafés or drinks does a 1 kg bag serve?",
        a: "At 3 g per latte, one 1 kg bag makes roughly 333 drinks; at 2 g per bowl or standard cup, it yields 500 servings.",
      },
      {
        q: "How should cafés store opened 1 kg matcha bags?",
        a: "Reseal tightly after scooping or decant a day's service tin onto the bar while keeping the main foil bag in a cool, dark cupboard away from espresso steam and sunlight.",
      },
    ],
  },
  {
    slug: "choosing-wholesale-matcha-grades-01-to-05",
    title: "Choosing between wholesale grades 01 Mist through 05 Summit",
    dek: "How harvest season and 5–25 µm milling map across lattes, iced pours, straight usucha, and bakery production.",
    metaDescription:
      "Compare Guirui wholesale matcha grades 01 Mist through 05 Summit by harvest season, particle size (5–25 µm), flavour profile, and café menu application.",
    publishedAt: "2026-10-28",
    readMinutes: 5,
    hero: {
      src: "/images/guides/choosing-wholesale-matcha-grades-01-to-05.webp",
      alt: "Song-style botanical study of three distinct tea twigs beside three porcelain tasting cups of jade-green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick grade match",
        text: "Pour 01 Mist (15–25 µm) for baked goods and high-volume flavoured lattes, 02 Dew (10–15 µm) as your everyday café latte house pour, 03 Grove (first harvest, 10–15 µm) for elevated lattes and straight usucha, and 04 Ridge or 05 Summit (5–10 µm) for straight tea service.",
      },
      {
        type: "table",
        caption: "Guirui wholesale matcha grades 01–05",
        headers: ["Grade", "Harvest", "Particle size", "Recommended menu role"],
        rows: [
          ["01 Mist", "First or second", "15–25 µm", "Bakery production, syrups, everyday iced & flavoured lattes"],
          ["02 Dew", "First or second", "10–15 µm", "House café matcha latte (hot & iced) with balanced body"],
          ["03 Grove", "First harvest", "10–15 µm", "Signature single-origin latte and straight usucha bowls"],
          ["04 Ridge", "First harvest", "5–10 µm", "Specialty tea bar usucha, koicha, and pure iced bowls"],
          ["05 Summit", "First harvest", "5–10 µm", "Flagship tasting bowls and thick koicha service"],
        ],
      },
      {
        type: "p",
        text: "Many coffee bars stock two bags: Grade 02 Dew for daily milk service and Grade 03 Grove or 04 Ridge for guests ordering matcha straight with water or oat milk unsweetened.",
      },
      { type: "cta", href: "/apply", label: "Apply to order a 6 × 20 g sample box" },
    ],
    faq: [
      {
        q: "Are all five wholesale matchas single origin?",
        a: "Yes. Every grade 01 through 05 is single-origin, single-cultivar tea grown and milled by our family on Fanjing Mountain in Guizhou.",
      },
    ],
  },
  {
    slug: "cafe-matcha-bar-workflow",
    title: "Café matcha workflow: batching concentrates vs. whisking to order",
    dek: "Two reliable bar setups that keep green colour vivid, eliminate clumps, and keep morning ticket times fast.",
    metaDescription:
      "Design a fast café matcha bar workflow: compare whisking to order vs. cold-batching concentrates for rush service without losing bright green colour.",
    publishedAt: "2026-09-23",
    readMinutes: 5,
    hero: {
      src: "/images/guides/cafe-matcha-bar-workflow.webp",
      alt: "Warm milk poured from a white porcelain ewer into bright jade-green whisked matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Two proven café workflows",
        text: "Whisk to order in spouted bowls (20 seconds) when matcha is a signature craft drink, or prepare a chilled, unsweetened sifted paste/concentrate for a 2–3 hour morning rush using 10–15 µm powder.",
      },
      {
        type: "table",
        caption: "Whisk-to-order vs. rush-hour concentrate",
        headers: ["Workflow", "Ticket speed", "Quality & waste control"],
        rows: [
          ["Whisk to order (chawan or aerator)", "25–35 seconds", "Peak aroma and foam; zero leftover waste"],
          ["Chilled morning batch (unsweetened)", "10–12 seconds", "Fast pour during rush; shake gently before each drink and discard after 3 hours"],
        ],
      },
      {
        type: "list",
        items: [
          "Pre-sift your service tin before opening so baristas never fight dry static clumps mid-rush.",
          "Keep kettle or batch water calibrated at 75°C (never espresso-group 93°C boiling water, which scorches tea).",
          "Keep service tins closed between drinks so espresso steam does not clump open powder.",
        ],
      },
      { type: "cta", href: "/apply", label: "Open a wholesale account" },
    ],
    faq: [
      {
        q: "Why should cafés avoid pulling espresso-group water directly onto matcha?",
        a: "Group-head water sits near 92–95°C, which turns delicate green tea dull olive and sharp. Use a dedicated 75°C kettle or cooling pitcher.",
      },
    ],
  },
  {
    slug: "calculating-matcha-cost-per-drink-1kg-yield",
    title: "Calculating matcha cost per drink: 1 kg bag yield guide",
    dek: "Exact serving counts and drink-cost math for 2 g, 2.5 g, 3 g, and 4 g café recipes across 1 kg wholesale bags.",
    metaDescription:
      "Calculate matcha cost per drink from 1 kg wholesale bags: see exact yields for 2 g, 2.5 g, 3 g, and 4 g café servings across lattes and straight bowls.",
    publishedAt: "2026-08-19",
    readMinutes: 4,
    hero: {
      src: "/images/guides/calculating-matcha-cost-per-drink-1kg-yield.webp",
      alt: "Song-style painting of a carved stone tea mill resting beside a clean dish of jade-green tea powder",
    },
    blocks: [
      {
        type: "callout",
        title: "Yield formula",
        text: "Divide 1,000 grams by your bar's standard dose in grams. At 3 g per 12 oz latte, a 1 kg bag yields 333 drinks; at 2.5 g it yields 400 drinks; at 2 g for usucha it yields 500 servings.",
      },
      {
        type: "table",
        caption: "1 kg bag serving yields by bar dose",
        headers: ["Drink format", "Typical dose", "Drinks per 1 kg bag"],
        rows: [
          ["Straight usucha bowl", "2.0 g", "500 bowls"],
          ["Hot 8 oz latte", "2.5 g", "400 lattes"],
          ["Iced 12 oz latte", "3.0 g", "333 iced lattes"],
          ["Large 16 oz iced or koicha", "4.0 g", "250 servings"],
        ],
      },
      {
        type: "p",
        text: "Because matcha needs no espresso machine maintenance or dial-in purge waste, nearly 100% of each 1 kg bag turns directly into billable cups once you pre-sift and portion consistently with a 0.1 g bar scale.",
      },
      { type: "cta", href: "/apply", label: "Unlock wholesale 1 kg pricing" },
    ],
    faq: [
      {
        q: "How much waste should cafés budget for when whisking matcha?",
        a: "Portioning with a 0.1 g scale and pre-sifting keeps bar loss under 2%, far lower than coffee espresso dial-in waste.",
      },
    ],
  },
  {
    slug: "adding-roasted-hojicha-to-cafe-menu",
    title: "Adding roasted hojicha to your café menu: evening and seasonal drinks",
    dek: "Capture decaf-only afternoon and after-dinner guests with caramel-toasty roasted green tea lattes.",
    metaDescription:
      "Grow afternoon and evening café sales with 1 kg roasted hojicha powder: low-caffeine caramel lattes, simple 80°C bar prep, and pastry pairings.",
    publishedAt: "2026-07-15",
    readMinutes: 4,
    hero: {
      src: "/images/guides/adding-roasted-hojicha-to-cafe-menu.webp",
      alt: "A russet hojicha latte by a moon-gate window on an autumn evening",
    },
    blocks: [
      {
        type: "callout",
        title: "Why hojicha earns its own bar spot",
        text: "Roasted hojicha powder offers guests who skip afternoon caffeine a rich, caramel-toasty alternative to decaf espresso—using the exact same whisking workflow, milk pitchers, and syrups your bar already stocks.",
      },
      {
        type: "p",
        text: "Cafés that add a single hojicha latte alongside matcha often see high repeat orders from guests who love toasted, nutty profiles with oat milk or honey in the afternoon and cooler autumn/winter months.",
      },
      {
        type: "list",
        items: [
          "Simple bar standard: 2.5–3 g Roasted Hojicha whisked with 30 ml hot water (80°C) into a smooth paste, topped with 150–180 ml steamed or iced milk.",
          "Zero extra equipment: shares the same chawan, whisk, or handheld frother station as your matcha.",
          "Bakery crossover: pastry kitchens use the exact same 1 kg bag for choux cream, pudding, cookies, and shortbread.",
        ],
      },
      { type: "cta", href: "/apply", label: "Apply for wholesale hojicha" },
    ],
    faq: [
      {
        q: "Does hojicha require cold storage like ceremonial matcha?",
        a: "Keep it sealed airtight away from light and steam in a cool cupboard; because it is already roasted, its caramel flavour holds steady cleanly on bar.",
      },
    ],
  },
]

export function getWholesaleGuide(slug: string): WholesaleGuide | undefined {
  return WHOLESALE_GUIDES.find((g) => g.slug === slug)
}
