import type { JournalArticle } from "../types.ts"

export const CHAWAN_ARTICLES: JournalArticle[] = [
  {
    slug: "history-of-the-chawan",
    title: "The history of the chawan: from Song Jian ware to modern tea bowls",
    category: "chawan",
    eyebrow: "Teaware",
    dek: "Why the wide tea bowl began as a Song-dynasty innovation for whisking diancha—and why dark glazes changed tea.",
    metaDescription:
      "Explore the history of the chawan tea bowl from Song-dynasty Jian ware (tenmoku) in China to Japanese Raku bowls and modern spouted pouring chawan.",
    publishedAt: "2026-09-22",
    readMinutes: 5,
    hero: {
      src: "/images/journal/history-of-the-chawan.webp",
      alt: "Song-style painting of a black Jian-ware bowl, a celadon lotus bowl, and a hand-built clay chawan on a dark table",
    },
    blocks: [
      {
        type: "callout",
        title: "Key history",
        text: "The chawan evolved alongside whisked powdered tea in Song-dynasty China, where thick iron-glazed Jian ware (later called tenmoku in Japan) held heat and framed pale tea foam. Over centuries, potters shaped wider bowls for easy bamboo whisking and added pouring spouts for modern lattes.",
      },
      {
        type: "p",
        text: "Before powdered tea existed, bowls were small tasting cups for boiled or steeped tea. Once Song drinkers began whisking tea directly inside the vessel with a bamboo whisk, the vessel had to become wide, thick-walled, and comfortable in two hands.",
      },
      {
        type: "h2",
        text: "From Jian ware (tenmoku) to Raku and katakuchi",
      },
      {
        type: "table",
        caption: "Evolution of the matcha bowl",
        headers: ["Style", "Origin", "Why potters shaped it that way"],
        rows: [
          ["Jian ware (Tenmoku)", "Song China (Fujian)", "Conical dark iron glaze kept heat and contrasted against pale foam"],
          ["Raku & Hagi", "16th-century Japan", "Low-fired, porous clay felt warm in the palms for chanoyu"],
          ["Katakuchi (pouring chawan)", "Modern tea & coffee bars", "Pinched spout lets you whisk properly, then pour cleanly into a glass"],
        ],
      },
      { type: "cta", href: "/journal/how-to-choose-a-chawan", label: "How to choose your chawan" },
      { type: "cta", href: "/products/ritual-preparation-set", label: "See our pouring chawan set" },
    ],
    faq: [
      {
        q: "Why are traditional matcha bowls wider than coffee mugs?",
        a: "A bamboo whisk needs 11–13 cm of open width and a broad floor so your wrist can move rapidly in a W-shape without hitting steep walls.",
      },
    ],
    relatedSlugs: [
      "how-to-choose-a-chawan",
      "whisked-tea-song-china",
      "spouted-katakuchi-vs-traditional-chawan",
    ],
  },
  {
    slug: "how-to-choose-a-chawan",
    title: "How to choose the right chawan: size, shape, base and material",
    category: "chawan",
    eyebrow: "Teaware",
    dek: "What bowl diameter, wall angle, interior floor, and glaze actually change when you whisk matcha at home.",
    metaDescription:
      "A practical guide to choosing a matcha bowl (chawan): ideal diameter, flat vs. curved floor, ceramic vs. glass, and why interior colour helps you whisk.",
    publishedAt: "2026-09-14",
    readMinutes: 5,
    hero: {
      src: "/images/journal/history-of-the-chawan.webp",
      alt: "Song-style painting of a black Jian-ware bowl, a celadon lotus bowl, and a hand-built clay chawan on a dark table",
    },
    blocks: [
      {
        type: "callout",
        title: "What to look for first",
        text: "For effortless whisking, choose a chawan 11 to 13 cm wide with vertical or gently flared walls and a broad, gently curved base (not a steep V-cone). Dark or matte interiors make it easier to see foam and catch stray clumps.",
      },
      {
        type: "p",
        text: "Almost anyone who has tried whisking matcha in a narrow breakfast mug discovers the same problem: the whisk jams against the sides, splashes tea over the rim, and leaves dry powder stuck in the corner.",
      },
      {
        type: "h2",
        text: "Four dimensions that decide how a bowl whisks",
      },
      {
        type: "table",
        caption: "Chawan sizing and material guide",
        headers: ["Feature", "Ideal range", "Why it matters"],
        rows: [
          ["Diameter", "11–13 cm (4.3–5.1 in)", "Gives full W-stroke clearance for an 80-prong chasen"],
          ["Height", "6.5–8.5 cm", "Deep enough to contain splashes while whisking briskly"],
          ["Interior floor", "Wide, flat-to-gently-curved", "Prevents powder from hiding in sharp bottom corners"],
          ["Material", "Stoneware, porcelain, or thick glass", "Stoneware retains 75°C warmth cleanly during whisking"],
        ],
      },
      {
        type: "p",
        text: "If you mostly drink iced matcha or lattes, look for a chawan with a pouring spout (katakuchi) so you can whisk in full space and pour without dripping.",
      },
      { type: "cta", href: "/products/ritual-preparation-set", label: "Explore our Ritual Preparation Set" },
      { type: "cta", href: "/journal/spouted-katakuchi-vs-traditional-chawan", label: "Spouted vs. traditional chawan" },
    ],
    faq: [
      {
        q: "Can I use a cereal bowl if I don't own a chawan?",
        a: "Yes—any wide ceramic bowl with a smooth, flat bottom works while you start out, though steep vertical chawan walls reduce splashing.",
      },
    ],
    relatedSlugs: [
      "spouted-katakuchi-vs-traditional-chawan",
      "how-to-care-for-ceramic-chawan",
      "history-of-the-chawan",
    ],
  },
  {
    slug: "spouted-katakuchi-vs-traditional-chawan",
    title: "Spouted bowl (katakuchi) vs. traditional chawan: which suits your routine?",
    category: "chawan",
    eyebrow: "Teaware",
    dek: "Why a pouring chawan bridges traditional usucha whisking and clean, spill-free iced matcha lattes.",
    metaDescription:
      "Compare a spouted pouring chawan (katakuchi) with a traditional round chawan: sipping straight vs. pouring cleanly into iced glasses and milk.",
    publishedAt: "2026-05-09",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-iced-pour.webp",
      alt: "Whisked matcha poured from a dark tea bowl over ice in a tall, pale porcelain cup",
    },
    blocks: [
      {
        type: "callout",
        title: "Simple rule of thumb",
        text: "Buy a traditional round chawan if you drink straight usucha and koicha directly from the bowl. Choose a spouted katakuchi bowl if you alternate between straight bowls and pouring shots over ice or steamed milk.",
      },
      {
        type: "p",
        text: "A spouted chawan keeps the wide whisking floor of a classic tea bowl while solving the biggest morning annoyance of making lattes: pouring green tea out of a wide, rimless bowl without dripping down the outside.",
      },
      {
        type: "h2",
        text: "Comparing the two shapes day to day",
      },
      {
        type: "table",
        caption: "Spouted katakuchi vs. round chawan",
        headers: ["Routine", "Spouted Katakuchi", "Traditional Round Chawan"],
        rows: [
          ["Drinking usucha straight", "Works well from the non-spout side", "Classic two-handed rim balance"],
          ["Making hot or iced lattes", "Clean, drip-free pour into milk or ice", "Prone to dribbling down the outer wall"],
          ["Serving two people", "Easy to split one bowl evenly", "Meant for one person per bowl"],
        ],
      },
      { type: "cta", href: "/products/ritual-preparation-set", label: "See our pouring chawan set" },
      { type: "cta", href: "/brew/iced-matcha", label: "Try iced matcha" },
    ],
    faq: [
      {
        q: "Can I drink straight from a spouted chawan?",
        a: "Yes. Simply hold the bowl with the spout pointing to the side and sip from the smooth opposite rim.",
      },
    ],
    relatedSlugs: [
      "how-to-choose-a-chawan",
      "how-to-care-for-ceramic-chawan",
      "how-to-layer-iced-matcha-drinks",
    ],
  },
  {
    slug: "how-to-care-for-ceramic-chawan",
    title: "How to care for a handmade ceramic chawan",
    category: "chawan",
    eyebrow: "Care",
    dek: "Warm water rinsing, skipping harsh dish soap on unglazed stoneware, and drying your tea bowl without crazing.",
    metaDescription:
      "Learn how to clean, dry, and preserve a handmade ceramic chawan: why warm water beats harsh detergents and how to prevent glaze cracks and stains.",
    publishedAt: "2026-05-01",
    readMinutes: 4,
    hero: {
      src: "/images/brew/tools-care.webp",
      alt: "A bamboo whisk drying upright on a porcelain whisk rest beside a bamboo scoop on linen",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick care guide",
        text: "Rinse your chawan with warm water right after finishing your tea, wipe gently with a soft cloth, and let it air-dry completely on natural wood or linen. Avoid dishwashers, abrasive pads, and scented dish soap on porous unglazed clay.",
      },
      {
        type: "p",
        text: "Because tea contains only water and finely milled leaf, a ceramic chawan rarely needs soap. Scented detergents can linger inside microscopic crazing lines or unglazed clay feet and taint tomorrow's bowl.",
      },
      {
        type: "h2",
        text: "Daily cleaning and drying habits",
      },
      {
        type: "list",
        items: [
          "Rinse immediately after drinking so dried matcha residue does not stain the glaze.",
          "Skip the dishwasher: high heat and harsh tabs stress handmade stoneware glazes.",
          "Warm the bowl gently with tap or kettle-warmed water before whisking in winter so thermal shock never surprises thick pottery.",
          "Let the unglazed foot ring dry thoroughly before setting it back on a shelf.",
        ],
      },
      { type: "cta", href: "/brew/tools#care", label: "See all tool care notes" },
      { type: "cta", href: "/journal/how-to-clean-and-maintain-a-matcha-whisk", label: "How to care for a bamboo whisk" },
    ],
    faq: [
      {
        q: "How do I remove faint tea stains from a white chawan?",
        a: "Make a soft paste of baking soda and warm water, rub gently with your fingertips, and rinse thoroughly with clean warm water.",
      },
    ],
    relatedSlugs: [
      "how-to-choose-a-chawan",
      "how-to-clean-and-maintain-a-matcha-whisk",
      "essential-matcha-tools-guide",
    ],
  },
]
