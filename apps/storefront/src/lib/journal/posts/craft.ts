import type { JournalArticle } from "../types.ts"

export const CRAFT_ARTICLES: JournalArticle[] = [
  {
    slug: "how-green-tea-is-turned-into-matcha",
    title: "How green tea is turned into matcha: every step from shade to tin",
    category: "craft",
    eyebrow: "Craft",
    dek: "From spring shading and hand-picking to steaming, air-drying flat tencha, and fine micron milling.",
    metaDescription:
      "Follow every step that turns green tea leaves into matcha: pre-harvest shading, hand-picking, quick steaming, deveined tencha drying, and fine milling.",
    publishedAt: "2026-10-16",
    readMinutes: 6,
    hero: {
      src: "/images/journal/how-green-tea-is-turned-into-matcha.webp",
      alt: "Song-style courtyard scroll showing shaded tea rows, hand-picked shoots, steamed drying trays, and milled jade-green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Five stages from bush to bowl",
        text: "To turn Camellia sinensis leaves into matcha, the bushes are shaded before spring harvest, hand-picked, steamed for seconds to preserve bright colour, air-dried flat and deveined into tencha, and finally milled cleanly into a 5–25 µm powder.",
      },
      {
        type: "p",
        text: "Loose green tea and matcha come from the same plant, yet taste completely different. Because you whisk and swallow the entire tea leaf in matcha rather than discarding spent leaves, every step in the garden and mill matters.",
      },
      {
        type: "h2",
        text: "Step by step from shade to tin",
      },
      {
        type: "table",
        caption: "Stages of turning green tea into matcha",
        headers: ["Stage", "What happens", "Why it matters"],
        rows: [
          ["1. Shade", "Netting filters direct sun before harvest", "Boosts chlorophyll and sweet amino acids"],
          ["2. Pick", "Young shoots picked by hand in spring or summer", "Avoids woody mature stems and bruised leaves"],
          ["3. Steam & dry", "Brief steam halts oxidation; leaves dry flat unrolled", "Locks in luminous jade colour and fresh aroma"],
          ["4. Sort (tencha)", "Stems and coarse leaf veins are removed", "Leaves pure, tender leaf blade for smooth mouthfeel"],
          ["5. Mill & seal", "Finely milled to micron range and sealed light-tight", "Suspends smoothly in water without grit or staleness"],
        ],
      },
      {
        type: "p",
        text: "Once milled, surface area jumps dramatically—so freshly milled matcha must go straight into opaque, sealed tins or foil cartridges to protect aroma and colour.",
      },
      { type: "cta", href: "/journal/what-is-tencha", label: "Learn what tencha is" },
      { type: "cta", href: "/origin", label: "See our garden process" },
    ],
    faq: [
      {
        q: "Can you make matcha out of regular green tea leaves?",
        a: "Grinding pan-fired loose green tea produces a coarse, yellow-brown powder that settles quickly and tastes bitter. True matcha requires shaded, steamed, deveined tencha milled to micron scale.",
      },
    ],
    relatedSlugs: [
      "why-shade-growing-matters-for-matcha",
      "what-is-tencha",
      "stone-milling-vs-fine-milling-matcha",
    ],
  },
  {
    slug: "how-matcha-is-graded",
    title: "How matcha is graded — and why ceremonial grade is not regulated",
    category: "craft",
    eyebrow: "Grading",
    dek: "What actually separates ceremonial, café, and baking matcha when no legal authority regulates the word 'ceremonial'.",
    metaDescription:
      "Learn how matcha is graded by harvest, shading, leaf sorting, and micron size—and why the term 'ceremonial grade' has no legal standard.",
    publishedAt: "2026-08-05",
    readMinutes: 6,
    hero: {
      src: "/images/journal/matcha-cultivars-explained.webp",
      alt: "Song-style botanical study of three distinct tea twigs beside three porcelain tasting cups of jade-green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "The frank truth about grading",
        text: "No government or tea board legally defines 'ceremonial grade', 'premium grade', or 'culinary grade' matcha. Real quality comes from measurable facts: harvest season, shading, clean tencha deveining, and particle size.",
      },
      {
        type: "p",
        text: "Because 'ceremonial' is a marketing convention rather than a regulated seal, two tins carrying the exact same label can taste worlds apart. Asking how the leaf was grown and milled is far more reliable than reading adjectives on the front.",
      },
      {
        type: "h2",
        text: "What actually drives matcha grade",
      },
      {
        type: "list",
        items: [
          "Harvest: First spring buds yield gentle sweetness and creamy body; summer harvests bring brisker cut.",
          "Sorting: Pure, deveined tencha produces bright, clean cups without woody bitterness.",
          "Particle size: Finer milling (5–15 µm) suspends longer and feels silky straight with water.",
        ],
      },
      {
        type: "h2",
        text: "How Guirui grades transparently",
      },
      {
        type: "table",
        caption: "Guirui Matcha grade specifications",
        headers: ["Grade", "Harvest", "Particle size", "Best use"],
        rows: [
          ["01 Mist", "First or second", "15–25 µm", "Everyday lattes and baking"],
          ["02 Dew", "First or second", "10–15 µm", "Cafés, iced lattes, daily bowls"],
          ["03 Grove (Retail Ceremonial)", "First harvest", "10–15 µm", "Everyday usucha and refined lattes"],
          ["04 Ridge", "First harvest", "5–10 µm", "Usucha and thick koicha"],
          ["05 Summit", "First harvest", "5–10 µm", "Koicha and straight tasting"],
        ],
      },
      { type: "cta", href: "/journal/first-harvest-vs-second-harvest-matcha", label: "First vs. second harvest" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Grade 03 Grove (Ceremonial)" },
    ],
    faq: [
      {
        q: "Is 'AA' or 'AAA' matcha grade real?",
        a: "No universal standard exists for letter grades like AAA. Always check harvest timing, origin, and preparation intent instead.",
      },
    ],
    relatedSlugs: [
      "first-harvest-vs-second-harvest-matcha",
      "stone-milling-vs-fine-milling-matcha",
      "how-to-buy-quality-matcha-us-canada",
    ],
  },
  {
    slug: "stone-milling-vs-fine-milling-matcha",
    title: "Stone milling vs. modern fine milling: particle size, heat and honesty",
    category: "craft",
    eyebrow: "Milling",
    dek: "How granite mills and modern precision mills work, what micron size means for your palate, and why we state how we mill.",
    metaDescription:
      "Compare granite stone milling and modern fine milling for matcha: particle size in microns, heat control, shelf freshness, and Guirui's transparent approach.",
    publishedAt: "2026-07-20",
    readMinutes: 5,
    hero: {
      src: "/images/journal/stone-milling-vs-fine-milling-matcha.webp",
      alt: "Song-style painting of a carved stone tea mill resting beside a clean fine-milled jade tea dish on a wooden workbench",
    },
    blocks: [
      {
        type: "callout",
        title: "Our honest answer",
        text: "Granite stone mills are traditional and poetic, producing tiny batches slowly. Modern precision air/bead mills achieve tight 5–15 µm particle sizes at cool temperatures cleanly. At Guirui, our matcha is finely milled by machine—we never claim stone-milled.",
      },
      {
        type: "p",
        text: "Many matcha brands put 'stone-ground' on every tin because customers expect the phrase, even when commercial factories mill with modern equipment. Telling the truth matters more to us than borrowing a romantic word.",
      },
      {
        type: "h2",
        text: "What particle size actually feels like",
      },
      {
        type: "p",
        text: "Matcha does not dissolve like sugar—it suspends in water. If particles are coarse (above 25–30 µm), the bowl settles quickly and feels chalky on the tongue. Milled down to 5–15 µm, particles float smoothly in microfoam and coat the palate softly.",
      },
      {
        type: "table",
        caption: "Milling particle size and cup feel",
        headers: ["Particle range", "Suspension & mouthfeel", "Typical application"],
        rows: [
          ["5–10 µm", "Velvety, slow to settle, creamy koicha texture", "Straight bowls (usucha and koicha)"],
          ["10–15 µm", "Smooth, bright microfoam, easy whisking", "Everyday ceremonial bowls and café drinks"],
          ["15–25 µm", "Clean green-tea body, blends easily into milk", "Lattes, iced drinks, and baking"],
        ],
      },
      { type: "cta", href: "/journal/how-matcha-is-graded", label: "Explore matcha grades" },
      { type: "cta", href: "/origin", label: "Read how our garden works" },
    ],
    faq: [
      {
        q: "Does stone milling automatically taste better than machine milling?",
        a: "Leaf quality, shading, and keeping milling temperatures cool matter far more than the mill casing. Freshly milled, properly shaded first-harvest tencha tastes sweet and smooth regardless.",
      },
    ],
    relatedSlugs: [
      "how-green-tea-is-turned-into-matcha",
      "how-matcha-is-graded",
      "what-is-tencha",
    ],
  },
  {
    slug: "why-shade-growing-matters-for-matcha",
    title: "Why shade-growing matters: how blocking sunlight transforms tea leaves",
    category: "craft",
    eyebrow: "Cultivation",
    dek: "What happens inside a Camellia sinensis leaf under dark netting—and why unshaded powder tastes bitter.",
    metaDescription:
      "Discover why matcha bushes are shaded before harvest: how reducing sunlight boosts chlorophyll and L-theanine sweetness while keeping catechins gentle.",
    publishedAt: "2026-06-02",
    readMinutes: 5,
    hero: {
      src: "/images/brew/hero-brew.webp",
      alt: "A Song-style painting of Fanjing Mountain's split summit above shaded tea terraces, with a scholar whisking matcha in a pavilion",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick science of shade",
        text: "When tea bushes are shaded before harvest, the leaves adapt to low light by producing more green chlorophyll and retaining sweet L-theanine instead of converting it into brisk, bitter catechins.",
      },
      {
        type: "p",
        text: "Without shading, a green tea bush basking in full spring sunlight turns amino acids built over winter into crisp catechins—great for brisk steeped teas, but punishingly astringent when whisked as a whole-leaf powder.",
      },
      {
        type: "h2",
        text: "Three changes inside the shaded leaf",
      },
      {
        type: "list",
        items: [
          "Richer umami: L-theanine stays intact in the leaf, lending savoury broth-like sweetness.",
          "Softer astringency: Fewer bitter catechins form, keeping straight usucha and koicha smooth.",
          "Deep jade colour: Extra chlorophyll turns leaves dark emerald so whisked foam glows green.",
        ],
      },
      { type: "cta", href: "/journal/tea-species-for-matcha-camellia-sinensis", label: "Read about tea species" },
      { type: "cta", href: "/journal/matcha-vs-green-tea-powder", label: "Compare matcha vs. green tea powder" },
    ],
    faq: [
      {
        q: "Can natural mountain mist replace shade netting?",
        a: "Frequent mountain mist helps soften sunlight naturally, and stretches of dark netting before harvest push that shade effect further for bright colour and umami.",
      },
    ],
    relatedSlugs: [
      "how-green-tea-is-turned-into-matcha",
      "matcha-vs-green-tea-powder",
      "tea-species-for-matcha-camellia-sinensis",
    ],
  },
  {
    slug: "what-is-tencha",
    title: "What is tencha? The unmilled leaf behind every tin of matcha",
    category: "craft",
    eyebrow: "Leaf Craft",
    dek: "Why matcha starts as flat, unrolled, deveined tea leaves—and why you rarely see tencha brewed in a teapot.",
    metaDescription:
      "Learn what tencha is, how it differs from sencha and gyokuro by skipping rolling and removing stems, and why pure tencha makes smooth matcha.",
    publishedAt: "2026-05-25",
    readMinutes: 4,
    hero: {
      src: "/images/journal/how-green-tea-is-turned-into-matcha.webp",
      alt: "Song-style courtyard scroll showing shaded tea rows, hand-picked shoots, steamed drying trays, and milled jade-green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick definition",
        text: "Tencha is shade-grown green tea that has been steamed and dried flat without rolling, then stripped of stems and coarse veins. Once finely milled, tencha becomes matcha.",
      },
      {
        type: "p",
        text: "If you look at loose-leaf teas like sencha or gyokuro, every leaf is kneaded and rolled into tight needles so flavour infuses easily in a teapot. Tencha skips rolling completely.",
      },
      {
        type: "h2",
        text: "Tencha vs. gyokuro vs. sencha",
      },
      {
        type: "table",
        caption: "How tencha differs from steeped green teas",
        headers: ["Tea", "Shaded?", "Rolled?", "Stems removed?"],
        rows: [
          ["Tencha (for matcha)", "Yes", "No (dried flat)", "Yes (deveined before milling)"],
          ["Gyokuro", "Yes", "Yes (tight needles)", "No"],
          ["Sencha", "Usually no", "Yes (rolled needles)", "No"],
        ],
      },
      {
        type: "p",
        text: "Removing stems and midribs leaves only fragile, flavour-rich leaf blades that mill cleanly to micron fineness and stay sweet without woody bitterness.",
      },
      { type: "cta", href: "/glossary#tencha", label: "Read tencha in the glossary" },
      { type: "cta", href: "/journal/how-green-tea-is-turned-into-matcha", label: "See the full process" },
    ],
    faq: [
      {
        q: "Why does tencha stay fresher than milled matcha?",
        a: "Whole tencha flakes have far less exposed surface area than micron powder, so producers store tencha cold and mill small batches close to packing.",
      },
    ],
    relatedSlugs: [
      "how-green-tea-is-turned-into-matcha",
      "stone-milling-vs-fine-milling-matcha",
      "why-shade-growing-matters-for-matcha",
    ],
  },
  {
    slug: "matcha-vs-green-tea-powder",
    title: "Matcha vs. regular green tea powder: how to tell them apart",
    category: "craft",
    eyebrow: "Comparison",
    dek: "Spot the difference between true shaded matcha and ground unshaded green tea (funmatsu-cha) by colour, foam, and taste.",
    metaDescription:
      "Tell true matcha apart from regular green tea powder (funmatsu-cha): compare shading, stems, milling texture, colour, and behaviour in the bowl.",
    publishedAt: "2026-05-17",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-1-sift.webp",
      alt: "Hands sifting bright green matcha through a fine sieve into a dark tea bowl",
    },
    blocks: [
      {
        type: "callout",
        title: "At a glance",
        text: "Regular green tea powder (funmatsu-cha) is milled from unshaded, whole leaves—often stems included—making it olive-yellow, gritty, and sharply bitter. True matcha is milled only from shaded, deveined tencha, producing vivid jade colour, creamy microfoam, and sweet umami.",
      },
      {
        type: "p",
        text: "Not every green powder in a jar or café shaker is matcha. Because powdered sencha costs a fraction as much to produce, many low-cost tubs blend or substitute unshaded green tea powder.",
      },
      {
        type: "h2",
        text: "Four ways to tell them apart at a glance",
      },
      {
        type: "table",
        caption: "Matcha vs. regular green tea powder",
        headers: ["Test", "True Matcha", "Green Tea Powder (Funmatsu-cha)"],
        rows: [
          ["Leaf", "Shaded, steamed, deveined tencha", "Unshaded green tea, often pan-fired or steamed whole"],
          ["Colour", "Vibrant jade green", "Dull olive, khaki, or yellowish-green"],
          ["Texture", "Silky, fine clumping when pressed", "Sandy or gritty between fingers"],
          ["In water", "Suspends cleanly in tight microfoam", "Settles fast with thin, disappearing bubbles"],
        ],
      },
      { type: "cta", href: "/journal/how-to-buy-quality-matcha-us-canada", label: "Read our buying checklist" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop pure Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Can I use regular green tea powder in lattes?",
        a: "It works in heavily sweetened drinks, but you will taste sharp bitterness and notice sediment at the bottom of the glass.",
      },
    ],
    relatedSlugs: [
      "what-is-tencha",
      "why-shade-growing-matters-for-matcha",
      "matcha-color-myth-bright-green",
    ],
  },
]
