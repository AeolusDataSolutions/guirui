import type { JournalArticle } from "../types.ts"

export const BOTANY_ARTICLES: JournalArticle[] = [
  {
    slug: "tea-species-for-matcha-camellia-sinensis",
    title: "What tea species make the best matcha? Camellia sinensis explained",
    category: "botany",
    eyebrow: "Botany",
    dek: "Why small-leaf Camellia sinensis var. sinensis suits shading and sweet umami better than large-leaf assamica bushes.",
    metaDescription:
      "Learn which tea species are used for matcha: why small-leaf Camellia sinensis var. sinensis outperforms var. assamica under shade for sweet, smooth bowls.",
    publishedAt: "2026-10-08",
    readMinutes: 5,
    hero: {
      src: "/images/journal/tea-species-for-matcha-camellia-sinensis.webp",
      alt: "Song-style botanical painting of a Camellia sinensis tea branch with glossy green leaves and white five-petal blossoms on aged silk",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick answer",
        text: "True matcha comes from Camellia sinensis—specifically small-leaf Camellia sinensis var. sinensis rather than large-leaf var. assamica. Small-leaf highland varieties handle cool mountain weather, build sweet amino acids under shade, and resist harsh astringency.",
      },
      {
        type: "p",
        text: "When drinkers ask what kind of tea plant makes great matcha, the answer starts at the species level. Nearly all tea in the world comes from one evergreen plant, Camellia sinensis, divided into two main botanical varieties.",
      },
      {
        type: "h2",
        text: "Var. sinensis vs. var. assamica",
      },
      {
        type: "table",
        caption: "Camellia sinensis varieties compared for matcha",
        headers: ["Variety", "Leaf size & climate", "Suitability for matcha"],
        rows: [
          ["Camellia sinensis var. sinensis", "Small, tender leaves; thrives in cool, misty mountains", "Ideal: higher amino-acid sweetness, lower bitterness under shade"],
          ["Camellia sinensis var. assamica", "Broad, thick leaves; warm subtropical lowlands", "Too astringent and brisk for straight whisked bowls"],
        ],
      },
      {
        type: "h2",
        text: "Why mountain elevation helps small-leaf bushes",
      },
      {
        type: "p",
        text: "In high, misty mountain gardens like Fanjing Mountain in Guizhou, cooler temperatures slow down spring leaf expansion. Slow-grown shoots pack more savoury umami and aromatic oils into every gram before they are shaded and hand-picked.",
      },
      { type: "cta", href: "/journal/matcha-cultivars-explained", label: "Explore matcha cultivars" },
      { type: "cta", href: "/origin", label: "See our Fanjing Mountain garden" },
    ],
    faq: [
      {
        q: "Can matcha be made from Camellia sinensis var. assamica?",
        a: "Technically any dried tea leaf can be ground, but var. assamica is rich in brisk tannins suited to black tea and tastes overly astringent when whisked whole as matcha.",
      },
      {
        q: "Are green tea and matcha from the same plant?",
        a: "Yes. Both come from Camellia sinensis var. sinensis, but matcha bushes are shaded before harvest, steamed, deveined into tencha, and milled into fine powder.",
      },
    ],
    relatedSlugs: [
      "matcha-cultivars-explained",
      "why-shade-growing-matters-for-matcha",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "matcha-cultivars-explained",
    title: "Matcha cultivars explained: how tea plant varieties shape flavour",
    category: "botany",
    eyebrow: "Cultivars",
    dek: "From Samidori and Okumidori to Chinese mountain cultivars: why plant genetics change colour, foam, and sweetness.",
    metaDescription:
      "Understand how tea cultivars shape matcha flavour, colour, and creaminess, comparing well-known varieties and single-cultivar harvests.",
    publishedAt: "2026-09-30",
    readMinutes: 6,
    hero: {
      src: "/images/journal/matcha-cultivars-explained.webp",
      alt: "Song-style botanical study of three distinct tea twigs beside three porcelain tasting cups of jade-green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "At a glance",
        text: "Just as grape varietals shape wine, tea cultivars—cloned varieties of Camellia sinensis—determine leaf tenderness, harvest timing, jade colour, and umami richness. Single-cultivar matcha lets one variety speak clearly, while blends balance traits across harvests.",
      },
      {
        type: "p",
        text: "If you have ever tasted two tins of first-harvest matcha side by side and noticed one is creamy and mellow while the other is bright and grassy, cultivar genetics are often why.",
      },
      {
        type: "h2",
        text: "Notable cultivars you will see on matcha tins",
      },
      {
        type: "table",
        caption: "How cultivars influence the cup",
        headers: ["Cultivar", "Typical character", "Common use"],
        rows: [
          ["Okumidori", "Mild, rounded, deep jade green, low bitterness", "Everyday usucha and smooth lattes"],
          ["Samidori", "Balanced umami, vibrant emerald hue, creamy foam", "Straight ceremonial bowls"],
          ["Asahi / Gokou", "Intense savoury umami, thick body, rich aroma", "Thick tea (koicha) and competition lots"],
          ["Yabukita", "Bright, crisp, classic green tea briskness", "Often blended for structure and cut"],
        ],
      },
      {
        type: "h2",
        text: "Single-cultivar estates vs. regional blends",
      },
      {
        type: "p",
        text: "Every Guirui matcha grade is single origin and single cultivar from our family's mountain garden, rather than blended from distant provinces. Because bush genetics respond directly to spring rain and mist, each season tastes honest to the mountain that grew it.",
      },
      { type: "cta", href: "/journal/single-origin-vs-blended-matcha", label: "Single-origin vs. blended matcha" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Taste our single-cultivar Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "What is a single-cultivar matcha?",
        a: "Single-cultivar matcha is milled from one propagated variety of tea bush harvested from a single crop, preserving a distinct flavour rather than averaging multiple cultivars together.",
      },
      {
        q: "Is single-cultivar always better than blended matcha?",
        a: "Not automatically. Single-cultivar highlights terroir and personality, while skilled blends (gogumi) deliver steady year-round balance for high-volume cafés.",
      },
    ],
    relatedSlugs: [
      "tea-species-for-matcha-camellia-sinensis",
      "single-origin-vs-blended-matcha",
      "first-harvest-vs-second-harvest-matcha",
    ],
  },
  {
    slug: "single-origin-vs-blended-matcha",
    title: "Single-origin vs. blended matcha (gogumi): how to choose",
    category: "botany",
    eyebrow: "Sourcing",
    dek: "Why tea masters blend harvests for consistency—and when single-garden matcha rewards closer attention.",
    metaDescription:
      "Compare single-origin estate matcha with traditional gogumi blends: flavour character, year-round consistency, and which suits straight bowls or cafés.",
    publishedAt: "2026-06-18",
    readMinutes: 5,
    hero: {
      src: "/images/journal/guizhou-matcha-old-tea-province.webp",
      alt: "Song-style painting of mist-wrapped terraced tea gardens below Fanjing Mountain with woven baskets of spring tea leaves",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick comparison",
        text: "Blended matcha (gogumi) combines leaves from multiple gardens or cultivars so a tin tastes identical every month. Single-origin matcha comes from one farm and one place, showing the real character of that mountain and harvest.",
      },
      {
        type: "p",
        text: "Much like single-origin coffee or single-vineyard wine, single-origin matcha has grown rapidly as drinkers ask who grew their tea and where it was picked.",
      },
      {
        type: "h2",
        text: "Why traditional tea houses blend",
      },
      {
        type: "p",
        text: "Large tea houses buy tencha from dozens of small farms. Because weather shifts every spring, a master blender combines crisp, colourful, and full-bodied lots so customers receive the exact same flavour profile year after year.",
      },
      {
        type: "h2",
        text: "Why we keep our garden single-origin",
      },
      {
        type: "p",
        text: "At Guirui, we do not buy tencha on a wholesale market—our family grows and mills our own leaves on Fanjing Mountain. Keeping every batch single-origin lets you trace every tin straight back to one mountain garden.",
      },
      {
        type: "table",
        caption: "Single-origin vs. gogumi blended matcha",
        headers: ["Factor", "Single-Origin Matcha", "Blended (Gogumi) Matcha"],
        rows: [
          ["Source", "One farm or mountain estate", "Multiple farms, regions, or cultivars"],
          ["Flavour", "Expresses specific soil, weather, and harvest", "Consistent, predictable house taste year-round"],
          ["Best for", "Drinking straight (usucha/koicha) & curious palates", "High-volume menus needing identical flavour across years"],
        ],
      },
      { type: "cta", href: "/journal/matcha-cultivars-explained", label: "Read about cultivars" },
      { type: "cta", href: "/origin", label: "Visit our Fanjing Mountain garden" },
    ],
    faq: [
      {
        q: "Does 'single origin' mean single cultivar?",
        a: "Not always. Single origin means one farm or region, though a single estate may grow multiple cultivars. Guirui's matchas are both single-origin and single-cultivar.",
      },
    ],
    relatedSlugs: [
      "matcha-cultivars-explained",
      "how-to-buy-quality-matcha-us-canada",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "first-harvest-vs-second-harvest-matcha",
    title: "First harvest vs. second harvest matcha: what changes in the bowl",
    category: "botany",
    eyebrow: "Harvest",
    dek: "Why spring shoots hold more sweetness, how summer harvests behave in lattes, and how our five grades map to both.",
    metaDescription:
      "Compare first-harvest spring matcha with second-harvest summer matcha: umami sweetness, colour, astringency, and which belongs in straight bowls vs. lattes.",
    publishedAt: "2026-06-10",
    readMinutes: 5,
    hero: {
      src: "/images/journal/tea-species-for-matcha-camellia-sinensis.webp",
      alt: "Song-style botanical painting of a Camellia sinensis tea branch with glossy green leaves and white five-petal blossoms on aged silk",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick answer",
        text: "First-harvest matcha is picked from the opening spring flush after winter rest, delivering high umami, bright jade colour, and soft sweetness for straight bowls. Second-harvest leaves grow in warmer summer sun, bringing brisker body that cuts cleanly through milk and sugar.",
      },
      {
        type: "p",
        text: "After resting through winter, a tea bush pushes all its stored nutrients into its first tender buds of spring. Those opening leaves are prized everywhere matcha is made.",
      },
      {
        type: "h2",
        text: "Spring vs. summer in the cup",
      },
      {
        type: "table",
        caption: "First harvest vs. second harvest comparison",
        headers: ["Harvest", "Season", "Cup character", "Ideal preparation"],
        rows: [
          ["First harvest", "Spring", "Creamy, sweet umami, gentle aroma, low bitterness", "Usucha, koicha, delicate lattes"],
          ["Second harvest", "Summer", "Brisker, bolder green-tea bite, deeper earthiness", "Milk lattes, iced drinks, baking"],
        ],
      },
      {
        type: "h2",
        text: "How Guirui uses both harvests honestly",
      },
      {
        type: "p",
        text: "Our retail Ceremonial Matcha (Grade 03 Grove) and our top wholesale grades (04 Ridge and 05 Summit) are strictly first harvest. Our café-focused 01 Mist and 02 Dew grades draw from first or second harvests so bars can choose briskness for milk without overpaying for delicate koicha subtlety.",
      },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop First-Harvest Ceremonial Matcha" },
      { type: "cta", href: "/journal/how-matcha-is-graded", label: "See how matcha is graded" },
    ],
    faq: [
      {
        q: "Can you drink second-harvest matcha straight with water?",
        a: "You can, though it will taste noticeably brisker and more astringent than first-harvest matcha. Most drinkers prefer second-harvest tea with milk or in baking.",
      },
    ],
    relatedSlugs: [
      "how-matcha-is-graded",
      "why-shade-growing-matters-for-matcha",
      "latte-or-ceremonial",
    ],
  },
]
