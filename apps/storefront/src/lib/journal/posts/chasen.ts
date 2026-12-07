import type { JournalArticle } from "../types.ts"

export const CHASEN_ARTICLES: JournalArticle[] = [
  {
    slug: "how-to-choose-a-matcha-whisk-chasen",
    title: "How to choose a matcha whisk (chasen): prong counts and bamboo styles",
    category: "chasen",
    eyebrow: "Whisks",
    dek: "60, 80, 100, or 120 prongs—what tine count, handle thickness, and bamboo colour actually change in your bowl.",
    metaDescription:
      "Learn how to choose the right bamboo matcha whisk (chasen): compare 60, 80, 100, and 120 prong counts, usucha vs. koicha tines, and white vs. dark bamboo.",
    publishedAt: "2026-09-06",
    readMinutes: 5,
    hero: {
      src: "/images/brew/tools.webp",
      alt: "Matcha tools laid out on a low table: bamboo whisk, bamboo scoop, sieve, tea bowl, whisk rest, ewer and tea caddy",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick buying rule",
        text: "For almost every home drinker, an 80-prong white or light-bamboo chasen is the sweet spot: flexible enough to whip tight microfoam for usucha and iced lattes, yet sturdy enough to last months with daily rinsing.",
      },
      {
        type: "p",
        text: "A bamboo chasen looks simple, yet every whisk is hand-split from a single cylinder of cured bamboo. The number and thickness of those curved inner and outer prongs determine how easily air enters your tea.",
      },
      {
        type: "h2",
        text: "Prong counts compared",
      },
      {
        type: "table",
        caption: "Bamboo chasen prong counts and uses",
        headers: ["Prongs", "Tine feel", "Best for"],
        rows: [
          ["48–64 (thick tines)", "Sturdy, spaced apart", "Thick koicha kneading and robust mixing"],
          ["80 (kazuho)", "Balanced flexibility and durability", "Daily usucha, iced matcha, and matcha lattes"],
          ["100–120 (fine tines)", "Ultra-fine, cloud-like foam quickly", "Thin usucha foam when handled gently"],
        ],
      },
      {
        type: "h2",
        text: "Does bamboo colour change performance?",
      },
      {
        type: "p",
        text: "Golden white bamboo, smoked/charred bamboo, and dark spotted purple bamboo all work well when cured properly. Focus on smooth, even tine tips without splinters and a comfortable handle diameter rather than decorative dye.",
      },
      { type: "cta", href: "/journal/how-to-clean-and-maintain-a-matcha-whisk", label: "How to maintain your whisk" },
      { type: "cta", href: "/products/ritual-preparation-set", label: "Shop the Ritual Preparation Set" },
    ],
    faq: [
      {
        q: "Are electric milk frothers a replacement for a bamboo chasen?",
        a: "A handheld frother suspends matcha in a pinch, but spins in a tight circle that leaves coarser bubbles. A curved bamboo chasen sweeps the bowl floor and builds finer foam.",
      },
    ],
    relatedSlugs: [
      "how-to-clean-and-maintain-a-matcha-whisk",
      "when-to-replace-a-matcha-whisk",
      "how-to-choose-a-chawan",
    ],
  },
  {
    slug: "how-to-clean-and-maintain-a-matcha-whisk",
    title: "How to prepare, clean and maintain a bamboo matcha whisk",
    category: "chasen",
    eyebrow: "Care",
    dek: "Pre-soak before whisking, rinse in warm water with zero soap, and dry upright on a whisk stand.",
    metaDescription:
      "Keep your bamboo matcha whisk (chasen) clean and springy: warm-water pre-soak, rinsing without dish soap, upright kusenaoshi drying, and mold prevention.",
    publishedAt: "2026-08-29",
    readMinutes: 5,
    hero: {
      src: "/images/journal/how-to-clean-and-maintain-a-matcha-whisk.webp",
      alt: "Song-style painting of a bamboo whisk drying upright on a celadon ceramic stand beside a bowl of clear warm water",
    },
    blocks: [
      {
        type: "callout",
        title: "Four rules for a long-lived whisk",
        text: "Soak the tines in warm water for 10 seconds before whisking so dry bamboo flexes instead of snapping. Rinse only in warm water (never soap or a dishwasher), shake dry gently, and rest upright on a ceramic kusenaoshi.",
      },
      {
        type: "p",
        text: "Most bamboo whisks fail early not from age, but from dry whisking against pottery or drying damp inside an airtight box.",
      },
      {
        type: "h2",
        text: "Before and after every bowl",
      },
      {
        type: "list",
        items: [
          "1. Pre-soak: Swish the chasen in warm water while warming your chawan. Hydrated bamboo turns supple and resists splitting.",
          "2. Hover lightly: Keep the tines just clear of the bowl floor so they sweep the liquid without grinding against ceramic.",
          "3. Warm-water rinse: Whisk briskly in clean warm water for a few seconds immediately after drinking. Never use dish soap—bamboo absorbs scents.",
          "4. Dry upright on a stand: Gently flick off excess drops and place upright on a whisk rest away from direct sun so the outer curve holds its tulip shape.",
        ],
      },
      { type: "cta", href: "/brew/tools#care", label: "See tools & care" },
      { type: "cta", href: "/journal/when-to-replace-a-matcha-whisk", label: "When to replace a whisk" },
    ],
    faq: [
      {
        q: "Can I put a bamboo matcha whisk in the dishwasher?",
        a: "No. High heat, steam, and detergent split the fine bamboo tines and warp the handle.",
      },
      {
        q: "What if I do not own a whisk stand (kusenaoshi)?",
        a: "Stand the whisk handle-down on its flat base in an airy spot away from closed cupboards so water drains and air circulates freely around the tines.",
      },
    ],
    relatedSlugs: [
      "when-to-replace-a-matcha-whisk",
      "how-to-choose-a-matcha-whisk-chasen",
      "how-to-care-for-ceramic-chawan",
    ],
  },
  {
    slug: "when-to-replace-a-matcha-whisk",
    title: "When to replace your matcha whisk: bent, splayed and broken tines",
    category: "chasen",
    eyebrow: "Tools",
    dek: "How to spot when a bamboo whisk has reached the end of its service life—and why broken bristles belong out of your cup.",
    metaDescription:
      "Know when to replace your bamboo matcha whisk (chasen): cracked centre knot, snapped tine tips, permanent splaying, or lingering moisture.",
    publishedAt: "2026-04-23",
    readMinutes: 4,
    hero: {
      src: "/images/brew/tools-care.webp",
      alt: "A bamboo whisk drying upright on a porcelain whisk rest beside a bamboo scoop on linen",
    },
    blocks: [
      {
        type: "callout",
        title: "When it is time for a fresh chasen",
        text: "With daily home use, a well-rinsed bamboo whisk typically lasts 6 to 12 months. Replace it as soon as multiple tines snap off, the central curled knot opens, or dark mildew spots cannot be rinsed clean.",
      },
      {
        type: "p",
        text: "A bamboo whisk is a natural tool designed to wear gradually—much like a wooden spoon or pastry brush. Noticeable changes in your bowl's foam are usually your first clue.",
      },
      {
        type: "h2",
        text: "Signs of normal wear vs. time to retire",
      },
      {
        type: "table",
        caption: "Whisk wear checklist",
        headers: ["Sign", "Normal or replace?", "What to do"],
        rows: [
          ["Centre tines uncurling slightly after soaking", "Normal", "Keep using; a kusenaoshi reshapes outer tines"],
          ["Tines splayed flat even after resting on a stand", "Replace soon", "Loses spring and takes twice as long to build foam"],
          ["Broken tine tips or snapped prongs", "Replace now", "Prevents bamboo splinters from landing in your bowl"],
          ["Dark spots or musty smell", "Replace now", "Mildew inside damp bamboo cannot be safely scrubbed out"],
        ],
      },
      { type: "cta", href: "/journal/how-to-choose-a-matcha-whisk-chasen", label: "Choose your next chasen" },
      { type: "cta", href: "/journal/how-to-clean-and-maintain-a-matcha-whisk", label: "Extend whisk life" },
    ],
    faq: [
      {
        q: "Why did the tightly curled middle knot open up?",
        a: "That centre knot naturally loosens after the first few warm-water whiskings—that is normal seasoning, not damage.",
      },
    ],
    relatedSlugs: [
      "how-to-clean-and-maintain-a-matcha-whisk",
      "how-to-choose-a-matcha-whisk-chasen",
      "essential-matcha-tools-guide",
    ],
  },
  {
    slug: "essential-matcha-tools-guide",
    title: "Matcha sieve, scoop and whisk stand: which tools actually matter?",
    category: "chasen",
    eyebrow: "Tools",
    dek: "What five tools do in a daily matcha setup, which three do the real work, and what you can swap in from your kitchen.",
    metaDescription:
      "Compare the five classic matcha tools—chawan bowl, chasen whisk, fine sieve, chashaku scoop, and kusenaoshi stand—plus practical kitchen substitutes.",
    publishedAt: "2026-04-15",
    readMinutes: 4,
    hero: {
      src: "/images/brew/tools.webp",
      alt: "Matcha tools laid out on a low table: bamboo whisk, bamboo scoop, sieve, tea bowl, whisk rest, ewer and tea caddy",
    },
    blocks: [
      {
        type: "callout",
        title: "The short version",
        text: "You do not need a cabinet full of equipment to make great matcha. A wide bowl, a bamboo whisk, and a fine sieve solve 95% of clumping and foam issues; the bamboo scoop and whisk stand make daily prep faster and extend whisk life.",
      },
      {
        type: "p",
        text: "Starting simple keeps morning tea calm rather than fussy. If you already own a kitchen scale or fine tea strainer, you can whisk an excellent bowl right away and add dedicated teaware piece by piece.",
      },
      {
        type: "h2",
        text: "Each tool's job and kitchen alternatives",
      },
      {
        type: "table",
        caption: "The five matcha tools ranked by impact",
        headers: ["Tool", "Job", "Kitchen substitute"],
        rows: [
          ["Fine sieve", "Breaks static powder clumps before water hits", "Fine mesh tea strainer"],
          ["Chasen (bamboo whisk)", "Suspends powder and builds smooth microfoam", "Small handheld frother (coarser foam)"],
          ["Chawan (wide bowl)", "Gives your wrist room for W-shaped strokes", "Any wide, flat-bottomed ceramic bowl"],
          ["Chashaku (bamboo scoop)", "Portions ~1–1.5 g per heaped scoop cleanly", "1/2 teaspoon or a 0.1 g kitchen scale"],
          ["Kusenaoshi (whisk stand)", "Holds whisk upright so tines dry in shape", "Air-dry handle-down on an open counter"],
        ],
      },
      { type: "cta", href: "/brew/tools", label: "Open the full tools page" },
      { type: "cta", href: "/products/ritual-preparation-set", label: "Shop the Ritual Preparation Set" },
    ],
    faq: [
      {
        q: "Should I buy a digital scale or rely on a bamboo scoop?",
        a: "A 0.1 g digital scale takes the guesswork out of your first ten bowls. Once you recognize how 2 g looks in your chashaku or teaspoon, measuring by eye becomes effortless.",
      },
    ],
    relatedSlugs: [
      "how-to-choose-a-chawan",
      "how-to-choose-a-matcha-whisk-chasen",
      "whisk-without-lumps",
    ],
  },
]
