import type { JournalArticle } from "../types.ts"

export const BUYING_ARTICLES: JournalArticle[] = [
  {
    slug: "latte-or-ceremonial",
    title: "A whisked bowl or a latte?",
    category: "buying",
    eyebrow: "Choosing",
    dek: "Two teas for a whisked bowl or a cup with milk.",
    metaDescription:
      "Choose between single-origin ceremonial matcha and roasted hojicha for your daily cup, whether you prefer a whisked bowl of usucha or a creamy latte.",
    publishedAt: "2026-11-16",
    readMinutes: 4,
    hero: {
      src: "/images/brew/method-latte.webp",
      alt: "A matcha latte with a leaf pattern beside a whisked matcha shot and a small milk pitcher",
    },
    blocks: [
      {
        type: "p",
        text: "Start with the flavour you want in the cup. Ceremonial Matcha is creamy and rounded. Roasted Hojicha has a toasty, caramel-sweet finish.",
      },
      { type: "h2", text: "Whisk a bowl of matcha" },
      {
        type: "p",
        text: "Whisk Ceremonial Matcha with hot water for a frothy bowl of usucha. For a latte, whisk it with a little water first, then add milk.",
      },
      { type: "h2", text: "Try a roasted hojicha latte" },
      {
        type: "p",
        text: "Whisk Roasted Hojicha into a smooth paste and top with steamed milk.",
      },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Ceremonial Matcha" },
      { type: "cta", href: "/products/roasted-hojicha", label: "Shop Roasted Hojicha" },
      { type: "cta", href: "/brew/matcha-latte", label: "Make a matcha latte" },
      { type: "cta", href: "/brew/usucha", label: "Whisk a bowl of usucha" },
    ],
    faq: [
      {
        q: "Can I use Ceremonial Matcha for lattes?",
        a: "Yes. Whisk 2–3 g with 40 ml of 75°C water into a smooth shot, then pour over steamed or iced milk.",
      },
    ],
    relatedSlugs: [
      "what-is-hojicha",
      "how-matcha-is-graded",
      "how-to-buy-quality-matcha-us-canada",
    ],
  },
  {
    slug: "how-to-store-matcha-for-freshness",
    title: "How to store matcha and how long it stays fresh after opening",
    category: "buying",
    eyebrow: "Storage",
    dek: "Light, air, heat, and moisture fade aroma fast—here is how to protect an open tin and avoid fridge condensation.",
    metaDescription:
      "Store matcha properly to preserve bright jade colour and sweet aroma: shield from light, oxygen, heat, and moisture, and learn the six-week freshness window.",
    publishedAt: "2026-07-28",
    readMinutes: 5,
    hero: {
      src: "/images/brew/tools.webp",
      alt: "Matcha tools laid out on a low table: bamboo whisk, bamboo scoop, sieve, tea bowl, whisk rest, ewer and tea caddy",
    },
    blocks: [
      {
        type: "callout",
        title: "Storage rule",
        text: "Keep opened matcha sealed tight in an opaque tin inside a cool, dry, dark cupboard, and enjoy it within about six weeks of opening. If you store unopened tins in the refrigerator, let a cold tin reach room temperature before breaking the seal.",
      },
      {
        type: "p",
        text: "Because matcha is milled to micron-fine particles, its surface area reacts quickly with the world around it. Four enemies strip away sweetness and turn emerald powder olive-brown: light, oxygen, heat, and moisture.",
      },
      {
        type: "h2",
        text: "The refrigerator condensation trap",
      },
      {
        type: "p",
        text: "Many people keep their daily open tin in the fridge door. Every time cold powder meets warm kitchen air, tiny moisture droplets condense inside the tin—causing clumps, stale aroma, and absorbed food odours. Reserve the fridge only for unopened spare tins, and warm them to room temperature first before opening.",
      },
      {
        type: "table",
        caption: "Matcha storage by state",
        headers: ["State", "Where to store", "Freshness window"],
        rows: [
          ["Unopened sealed tin or foil refill", "Cool dark pantry or fridge (sealed airtight)", "Best within 6–12 months of milling"],
          ["Opened daily tin", "Cool, dark, dry cupboard away from stove & sun", "Best within ~6 weeks of opening"],
        ],
      },
      { type: "cta", href: "/journal/refillable-matcha-tins-and-freshness", label: "Why 30 g refill tins stay fresher" },
      { type: "cta", href: "/products/ceremonial-matcha-refill", label: "Shop 30 g sealed refills" },
    ],
    faq: [
      {
        q: "Can I store matcha in a clear glass jar on my counter?",
        a: "No. Daylight breaks down chlorophyll rapidly and turns vibrant green powder dull yellow-brown within days.",
      },
    ],
    relatedSlugs: [
      "refillable-matcha-tins-and-freshness",
      "why-matcha-latte-looks-dull-or-brownish",
      "matcha-color-myth-bright-green",
    ],
  },
  {
    slug: "matcha-color-myth-bright-green",
    title: "The color myth: why neon green does not always mean better matcha",
    category: "buying",
    eyebrow: "Myths",
    dek: "Why judging matcha solely against a colour card misleads—and how cultivars, lighting, and roasting change natural hues.",
    metaDescription:
      "Uncover the matcha colour myth: why cultivar genetics and natural shading create varied jade tones, and why bright colour alone never proves cup quality.",
    publishedAt: "2026-07-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/matcha-cultivars-explained.webp",
      alt: "Song-style botanical study of three distinct tea twigs beside three porcelain tasting cups of jade-green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Truth about colour",
        text: "Freshly milled shaded matcha is vibrant jade green, never brownish or khaki—yet chasing an artificial neon-green hue on a colour chart misses half the story. Different Camellia sinensis cultivars naturally range from deep forest-jade to warm spring-green, while stale storage or unshaded leaves show dull olive-brown.",
      },
      {
        type: "p",
        text: "Social media has turned matcha buying into a colour-swatch contest. That pressure leads some processors to over-steam leaves or blend exclusively for pigment at the expense of creamy body and aroma.",
      },
      {
        type: "h2",
        text: "What colour actually tells you—and what it hides",
      },
      {
        type: "list",
        items: [
          "Dull olive, khaki, or tan powder usually signals unshaded leaf, too many stems, or old oxidized stock.",
          "Deep emerald, jade, and bright mossy greens all appear in fine first-harvest single-cultivar teas.",
          "Real proof is in the nose and bowl: fresh sweet-grassy aroma, smooth suspension, and clean finish without harsh bitterness.",
        ],
      },
      { type: "cta", href: "/journal/matcha-vs-green-tea-powder", label: "Matcha vs. green tea powder" },
      { type: "cta", href: "/journal/how-matcha-is-graded", label: "How matcha is graded" },
    ],
    faq: [
      {
        q: "Does brighter green always mean higher umami?",
        a: "Shade-growing raises both chlorophyll and amino acids together, so vibrant green correlates with shading—but cultivar genetics and harvest freshness decide real sweetness.",
      },
    ],
    relatedSlugs: [
      "matcha-vs-green-tea-powder",
      "how-matcha-is-graded",
      "why-matcha-latte-looks-dull-or-brownish",
    ],
  },
  {
    slug: "why-matcha-is-expensive-and-global-shortage",
    title: "Why matcha is expensive and why global supply stays tight",
    category: "buying",
    eyebrow: "Industry",
    dek: "One spring window, hand-picking, shading labour, and rising café demand—an honest look at matcha economics.",
    metaDescription:
      "Understand why real matcha costs more than loose green tea and why global matcha supply is tight: once-a-year spring buds, shading, and careful milling.",
    publishedAt: "2026-07-04",
    readMinutes: 5,
    hero: {
      src: "/images/journal/guizhou-matcha-old-tea-province.webp",
      alt: "Song-style painting of mist-wrapped terraced tea gardens below Fanjing Mountain with woven baskets of spring tea leaves",
    },
    blocks: [
      {
        type: "callout",
        title: "Why supply cannot scale overnight",
        text: "Fine ceremonial matcha can only be picked during a brief spring flush once a year, after shading the bushes and before sorting out stems and veins—which removes roughly a third of the dried leaf weight before milling even starts.",
      },
      {
        type: "p",
        text: "Global matcha café demand has surged for several years straight, while authentic mountain tea gardens cannot simply double output without stripping bushes bare and exhausting the soil.",
      },
      {
        type: "h2",
        text: "Where the cost comes from",
      },
      {
        type: "list",
        items: [
          "Shading & rotation: Bushes need weeks under shade netting and recovery time between harvests.",
          "Low yield after deveining: Stems and midribs are discarded to keep tencha smooth.",
          "Small-batch milling & air/sealed freight: Freshly milled powder must travel light-tight and well-packed.",
        ],
      },
      {
        type: "p",
        text: "In our garden on Fanjing Mountain, we let the trees set the pace of the harvest rather than over-picking to chase sudden spikes—and we sell direct from the farm rather than stacking distributor markups.",
      },
      { type: "cta", href: "/origin", label: "Read how our garden works" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "See direct-farm pricing" },
    ],
    faq: [
      {
        q: "Why is very cheap 'matcha' so much less expensive?",
        a: "Inexpensive green powders are usually unshaded machine-harvested leaves milled stems-and-all rather than first-harvest tencha.",
      },
    ],
    relatedSlugs: [
      "how-to-buy-quality-matcha-us-canada",
      "first-harvest-vs-second-harvest-matcha",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "how-to-buy-quality-matcha-us-canada",
    title: "How to buy quality matcha in the United States and Canada",
    category: "buying",
    eyebrow: "Buying Guide",
    dek: "A practical five-point checklist—origin clarity, harvest season, opaque packaging, pure ingredients, and sensible tin size.",
    metaDescription:
      "A five-point checklist for buying real matcha in the US and Canada: look for harvest timing, opaque tins, single-ingredient tea, and realistic serving sizes.",
    publishedAt: "2026-06-26",
    readMinutes: 5,
    hero: {
      src: "/images/brew/method-usucha.webp",
      alt: "A bowl of frothy usucha beside a bamboo whisk, osmanthus cakes and a plum blossom branch",
    },
    blocks: [
      {
        type: "callout",
        title: "5-point buying checklist",
        text: "Before ordering matcha in North America, verify five things: 100% pure tea (no sugar or milk powder), opaque airtight packaging, transparent origin and harvest season, 30 g–50 g household tin sizes you can finish within six weeks, and clear brewing specs.",
      },
      {
        type: "p",
        text: "Online tea listings often hide behind vague adjectives while omitting basic facts about harvest season and leaf origin. Checking these four signals takes thirty seconds and filters out stale or sweetened blends.",
      },
      {
        type: "h2",
        text: "What to inspect on any matcha label",
      },
      {
        type: "table",
        caption: "What to check before buying matcha online",
        headers: ["Signal", "Good sign", "Red flag"],
        rows: [
          ["Ingredients", "100% ground Camellia sinensis (tencha)", "Added cane sugar, maltodextrin, or flavours"],
          ["Packaging", "Opaque double-lidded tin or foil pouch", "Clear glass jars or thin plastic bags"],
          ["Origin & harvest", "Names specific mountain/region and harvest", "Vague 'premium AAA ceremonial' with zero specifics"],
          ["Pack size", "30 g tins (15 bowls) or sealed refills", "Giant 500 g home tubs that oxidize before finished"],
        ],
      },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Explore Ceremonial Matcha (30 g)" },
      { type: "cta", href: "/faq", label: "US & Canada shipping FAQ" },
    ],
    faq: [
      {
        q: "How many bowls are in a 30 g tin of matcha?",
        a: "At 2 grams per bowl of usucha, one 30 g tin makes 15 bowls—right inside the ~6-week freshness window after opening.",
      },
    ],
    relatedSlugs: [
      "how-matcha-is-graded",
      "how-to-store-matcha-for-freshness",
      "refillable-matcha-tins-and-freshness",
    ],
  },
  {
    slug: "refillable-matcha-tins-and-freshness",
    title: "Refillable matcha tins: cutting waste while keeping powder fresh",
    category: "buying",
    eyebrow: "Packaging",
    dek: "Why a 30 g tin plus foil-sealed refill cartridges protects delicate tea aroma better than buying oversized tubs.",
    metaDescription:
      "Learn why 30 g refillable matcha tins with foil-sealed refill cartridges keep powder fresher while reducing tin waste for daily matcha drinkers.",
    publishedAt: "2026-01-29",
    readMinutes: 4,
    hero: {
      src: "/images/brew/tools-care.webp",
      alt: "A bamboo whisk drying upright on a porcelain whisk rest beside a bamboo scoop on linen",
    },
    blocks: [
      {
        type: "callout",
        title: "Small packs stay fresher",
        text: "Opening a 30 g portion at a time limits how long powder sits exposed to oxygen and kitchen humidity—and reusing your sturdy outer tin with light-tight refill cartridges cuts packaging waste without sacrificing freshness.",
      },
      {
        type: "p",
        text: "Buying a massive 200 g tub for home use feels economical on paper, until month three when the bottom half tastes flat and dull. Thirty grams gives you fifteen fresh morning bowls right inside the peak six-week window.",
      },
      {
        type: "h2",
        text: "How to refill without losing freshness",
      },
      {
        type: "list",
        items: [
          "Keep your first outer Guirui tin clean and completely dry on a pantry shelf.",
          "When empty, wipe the interior with a dry linen cloth (never wash with water unless dried for 24 hours) and drop in a fresh 30 g sealed refill.",
          "Subscribe only at the pace you actually drink—every 2, 4, or 8 weeks.",
        ],
      },
      { type: "cta", href: "/products/ceremonial-matcha-refill", label: "Shop Ceremonial Matcha Refill" },
      { type: "cta", href: "/products/roasted-hojicha-refill", label: "Shop Roasted Hojicha Refill" },
    ],
    faq: [
      {
        q: "Should I wash my matcha tin between refills?",
        a: "Only wipe it out with a dry, clean cloth. Any trapped moisture inside a metal tin will clump your next batch of powder.",
      },
    ],
    relatedSlugs: [
      "how-to-store-matcha-for-freshness",
      "how-to-buy-quality-matcha-us-canada",
      "latte-or-ceremonial",
    ],
  },
]
