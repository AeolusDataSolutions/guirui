import type { JournalArticle } from "../types.ts"

export const BREWING_ARTICLES: JournalArticle[] = [
  {
    slug: "whisk-without-lumps",
    title: "How to whisk matcha without lumps",
    category: "brewing",
    eyebrow: "Brewing",
    dek: "Sifting, water temperature and the W-shaped whisk, step by step.",
    metaDescription:
      "Learn how to whisk matcha without lumps: sifting through a fine sieve, warming your bowl, 75°C water temperature, and brisk W-shaped strokes.",
    publishedAt: "2026-11-23",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-1-sift.webp",
      alt: "Hands sifting bright green matcha through a fine sieve into a dark tea bowl",
    },
    blocks: [
      {
        type: "p",
        text: "Lumps are the most common problem with a first bowl of matcha, and they are easy to fix. They come from the powder, not from anything you did wrong.",
      },
      { type: "h2", text: "Why matcha clumps" },
      {
        type: "p",
        text: "Matcha is milled to a very fine powder. Powder that fine clings together, and it settles into small clumps in the tin. Water cannot get inside a clump quickly, so a dry core survives the whisk.",
      },
      {
        type: "p",
        text: "Sift the powder straight into the bowl with a fine sieve. Warm the bowl first with hot water, then pour that water out. Press any stubborn clumps through the mesh with the back of your scoop.",
      },
      {
        type: "p",
        text: "For usucha, use 2 g of matcha (one heaped bamboo scoop) and 70 ml of water at 75°C (167°F). Never use boiling water. Let boiled water rest for a few minutes first.",
      },
      {
        type: "p",
        text: "Move the whisk quickly in a W-shape, brisk from the wrist rather than the whole arm. Keep the tines just off the bottom of the bowl so they do not scrape it. Whisk for 15 to 20 seconds, until a fine foam forms.",
      },
      {
        type: "image",
        src: "/images/brew/step-3-whisk.webp",
        alt: "A bamboo whisk moving through bright green matcha in a dark bowl",
        caption: "Quick strokes from the wrist, tines just clear of the bottom.",
      },
      { type: "h2", text: "If you already have lumps" },
      {
        type: "list",
        items: [
          "Press the lumps against the side of the bowl with the whisk, then whisk again.",
          "Next time, make a paste first: add a splash of water, work the powder smooth, then add the rest of the water.",
        ],
      },
      {
        type: "list",
        items: [
          "No foam: usually too much water or a slow whisk. Stick to 70 ml for usucha.",
          "Bitter taste: the water is probably too hot, or you whisked longer than about 20 seconds.",
          "Weak or watery: use a full heaped scoop (2 g) and less water. For something richer, try koicha.",
        ],
      },
      { type: "cta", href: "/brew/usucha", label: "Follow the usucha guide" },
      { type: "cta", href: "/brew/tools", label: "Meet the tools" },
    ],
    faq: [
      {
        q: "Can I skip sifting if I whisk longer?",
        a: "Whisking longer cannot break open tightly packed static clumps once they hit hot water. Five seconds of sifting before pouring solves clumping cleanly.",
      },
    ],
    relatedSlugs: [
      "w-and-m-whisking-motion-for-microfoam",
      "why-does-matcha-taste-bitter",
      "essential-matcha-tools-guide",
    ],
  },
  {
    slug: "why-does-matcha-taste-bitter",
    title: "Why does my matcha taste bitter? Six simple fixes",
    category: "brewing",
    eyebrow: "Troubleshooting",
    dek: "From boiling water and stale storage to dry lumps—every common cause of bitterness has an immediate fix.",
    metaDescription:
      "Fix bitter matcha fast: cool water from boiling down to 75°C, sift clumps, check powder freshness, and tune tea-to-water ratios for a sweet bowl.",
    publishedAt: "2026-08-21",
    readMinutes: 5,
    hero: {
      src: "/images/brew/step-2-pour.webp",
      alt: "Hot water poured gently from a slender porcelain ewer into a tea bowl of sifted matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Most common fix",
        text: "Ninety percent of bitter homemade bowls come from water that is too hot. Cool boiled water down to 75°C (167°F) before pouring, sift your powder first, and use at least 2 g per 70 ml so sweet umami balances brisk tea notes.",
      },
      {
        type: "p",
        text: "Matcha is not supposed to taste harsh or chalky. When a bowl bites your tongue, one of six everyday habits is almost always behind it.",
      },
      {
        type: "h2",
        text: "Six causes and how to fix each one",
      },
      {
        type: "table",
        caption: "Six causes of bitter matcha and their fixes",
        headers: ["Cause", "What happens", "Quick fix"],
        rows: [
          ["Boiling water (95–100°C)", "Extracts sharp catechins rapidly", "Let boiled water rest 2–3 minutes down to 75°C"],
          ["Over-whisking past 25 s", "Agitation over-extracts and cools foam", "Whisk briskly for 15–20 seconds, then stop"],
          ["Too little matcha for water", "Thin, watery astringency", "Keep 2 g powder to 70 ml water for usucha"],
          ["Unsifted dry clumps", "Pockets of raw powder hit the tongue", "Sift through a fine sieve before pouring"],
          ["Old or sun-exposed tin", "Aroma fades, leaving flat bitterness", "Store airtight in the dark and finish within ~6 weeks"],
          ["Second-harvest leaf drunk straight", "Natural briskness made for milk", "Use first-harvest ceremonial matcha for straight water"],
        ],
      },
      { type: "cta", href: "/journal/water-temperature-and-water-quality-for-matcha", label: "Read our water temperature guide" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Try first-harvest Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Does adding a pinch of salt reduce bitterness?",
        a: "Fixing water temperature to 75°C and using fresh first-harvest tea solves bitterness cleanly without masking natural tea flavour.",
      },
    ],
    relatedSlugs: [
      "water-temperature-and-water-quality-for-matcha",
      "whisk-without-lumps",
      "how-to-store-matcha-for-freshness",
    ],
  },
  {
    slug: "why-matcha-latte-looks-dull-or-brownish",
    title: "Why your matcha latte looks dull or brownish (and how to fix it)",
    category: "brewing",
    eyebrow: "Troubleshooting",
    dek: "Scalding water, oxidized powder, and milk temperature all dull bright emerald lattes into muddy olive cups.",
    metaDescription:
      "Stop your matcha latte from looking dull or brownish: check powder freshness, use 75°C water, whisk a concentrated shot first, and avoid scalding milk.",
    publishedAt: "2026-08-13",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-latte-milk.webp",
      alt: "Warm milk poured from a white porcelain ewer into bright jade-green whisked matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick fix",
        text: "To keep a matcha latte vibrant green, whisk 2–3 g of fresh, shaded first-harvest matcha with 40 ml of 75°C water into a dense paste first, then pour over warm (never boiling) or iced milk.",
      },
      {
        type: "p",
        text: "When a matcha latte turns khaki or brownish, chlorophyll has degraded either in the tin before brewing or inside the cup from excessive heat.",
      },
      {
        type: "h2",
        text: "Three checks for a bright emerald latte",
      },
      {
        type: "list",
        items: [
          "Check your powder before pouring: if it already looks olive-yellow in the tin, it is either unshaded green tea powder or oxidized from light and air.",
          "Drop your water temp: pouring boiling water straight onto 2 g of matcha turns bright green murky within seconds.",
          "Whisk a concentrated shot first: dumping powder directly into cold milk leaves speckles that never dissolve and look muddy.",
        ],
      },
      { type: "cta", href: "/brew/matcha-latte", label: "Follow the matcha latte recipe" },
      { type: "cta", href: "/journal/matcha-color-myth-bright-green", label: "Read about matcha colour" },
    ],
    faq: [
      {
        q: "Does oat milk make matcha look duller than dairy milk?",
        a: "Beige oat milks slightly mute pale greens compared to bright white dairy milk, so using 3 g of vibrant first-harvest matcha helps the colour stay luminous.",
      },
    ],
    relatedSlugs: [
      "matcha-vs-green-tea-powder",
      "how-to-store-matcha-for-freshness",
      "iced-matcha-latte-ratios-for-melting-ice",
    ],
  },
  {
    slug: "w-and-m-whisking-motion-for-microfoam",
    title: "The W- and M-shaped whisking motion: how to build fine microfoam",
    category: "brewing",
    eyebrow: "Technique",
    dek: "Why circular stirring leaves flat tea—and how brisk wrist back-and-forth strokes trap tight jade bubbles.",
    metaDescription:
      "Learn the W- and M-shaped bamboo whisking motion to build velvety matcha microfoam in 15–20 seconds without splashing or scraping your chawan.",
    publishedAt: "2026-04-07",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-3-whisk.webp",
      alt: "A bamboo whisk frothing bright jade-green matcha inside a dark tea bowl",
    },
    blocks: [
      {
        type: "callout",
        title: "Two-step wrist rhythm",
        text: "Whisk briskly from the wrist in a tight W or M pattern for 15 seconds with tines hovering just off the bowl floor, then slow down at the surface to sweep away large bubbles and leave velvety microfoam.",
      },
      {
        type: "p",
        text: "Stirring in slow circles pushes water in one direction without shearing air into the tea. Moving back and forth sharply across the bowl forces liquid through dozens of fine bamboo prongs hundreds of times in fifteen seconds.",
      },
      {
        type: "h2",
        text: "Three phases of a great bowl",
      },
      {
        type: "list",
        items: [
          "1. Disperse (3 seconds): Sweep the bottom gently to suspend sifted powder.",
          "2. Aerate in W/M strokes (15 seconds): Snap your wrist back and forth rapidly without pressing hard onto the ceramic floor.",
          "3. Polish the surface (3 seconds): Lift the whisk slightly into the top layer, trace a slow circle or figure-eight to pop large bubbles, and lift out cleanly from the centre.",
        ],
      },
      { type: "cta", href: "/brew/usucha", label: "Practice with usucha" },
      { type: "cta", href: "/journal/omotesenke-vs-urasenke-matcha-foam", label: "Explore tea foam styles" },
    ],
    faq: [
      {
        q: "Should the whisk touch the bottom of the bowl?",
        a: "Keep the tines hovering roughly a millimetre clear of the bottom so the delicate tips do not bend or grind against glazed stoneware.",
      },
    ],
    relatedSlugs: [
      "whisk-without-lumps",
      "how-to-choose-a-matcha-whisk-chasen",
      "omotesenke-vs-urasenke-matcha-foam",
    ],
  },
  {
    slug: "water-temperature-and-water-quality-for-matcha",
    title: "Water temperature and water quality for matcha: why 75°C works",
    category: "brewing",
    eyebrow: "Brewing",
    dek: "How temperature balances sweetness and astringency, plus why soft filtered water outshines hard tap water.",
    metaDescription:
      "Get matcha water right: why 75°C (167°F) brings out creamy umami instead of bitterness, and how water hardness affects colour and foam.",
    publishedAt: "2026-03-30",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-2-pour.webp",
      alt: "Steaming water poured from a slender white porcelain ewer into a tea bowl",
    },
    blocks: [
      {
        type: "callout",
        title: "Water spec",
        text: "Use soft, filtered water cooled to 75°C (167°F) for usucha and lattes, 70°C (158°F) for thick koicha, and 80°C (176°F) for roasted hojicha. Without a thermometer, pour boiled water into a cold cup first or rest the kettle lid-off for 2–3 minutes.",
      },
      {
        type: "p",
        text: "Over 95% of a bowl of usucha is water. Even first-harvest leaves taste dull in heavily chlorinated or mineral-hard tap water.",
      },
      {
        type: "h2",
        text: "Temperatures by preparation",
      },
      {
        type: "table",
        caption: "Target water temperature by drink",
        headers: ["Method", "Temperature", "Why"],
        rows: [
          ["Koicha (thick tea)", "70°C / 158°F", "Doubled tea needs gentle heat so sweetness shines"],
          ["Usucha & matcha latte", "75°C / 167°F", "Builds clean microfoam with rounded umami"],
          ["Hojicha latte", "80°C / 176°F", "Roasted leaves release caramel aroma cleanly slightly hotter"],
        ],
      },
      { type: "cta", href: "/brew", label: "Compare all brew temperatures" },
      { type: "cta", href: "/journal/why-does-matcha-taste-bitter", label: "Fix bitter bowls" },
    ],
    faq: [
      {
        q: "How do I cool boiling water without a variable-temp kettle?",
        a: "Each time you pour water from a kettle into an unheated ceramic vessel, it drops roughly 8–10°C. Transferring once to a pouring pitcher and then into your bowl brings boiling water right near 75–80°C.",
      },
    ],
    relatedSlugs: [
      "why-does-matcha-taste-bitter",
      "brew-koicha-or-usucha",
      "cold-whisked-and-cold-brew-matcha",
    ].filter((s) => s !== "brew-koicha-or-usucha").concat(["whisk-without-lumps"]),
  },
  {
    slug: "cold-whisked-and-cold-brew-matcha",
    title: "Cold-whisked and cold-brew matcha: brewing without hot water",
    category: "brewing",
    eyebrow: "Iced Brewing",
    dek: "How cold water slows catechin extraction, softens astringency, and works directly in milk or water.",
    metaDescription:
      "Learn how to make cold-whisked matcha without hot water: sifting, using a splash paste first, and why cold whisking softens tea astringency.",
    publishedAt: "2026-03-22",
    readMinutes: 4,
    hero: {
      src: "/images/brew/method-iced.webp",
      alt: "Song-style painting of a tall chilled glass of jade-green iced matcha on a quiet stone terrace",
    },
    blocks: [
      {
        type: "callout",
        title: "Cold whisking vs. whisk-then-ice",
        text: "Warm water builds thicker foam in 15 seconds, while cold-whisking directly in chilled water or milk yields a crisp, mellow cup with gentler astringency. Always sift first and work a small splash into a smooth paste before adding the rest of the cold liquid.",
      },
      {
        type: "p",
        text: "Cold powder clings together more stubbornly in ice water than at 75°C. Skipping the sieve or dumping a whole cold glass on top of dry powder is the main reason cold-whisked matcha clumps.",
      },
      {
        type: "h2",
        text: "Step by step with cold water or milk",
      },
      {
        type: "list",
        items: [
          "1. Sift 2 g matcha into a wide bowl.",
          "2. Add just 20 ml cold water or milk and whisk into a glossy paste.",
          "3. Add the remaining 60–100 ml cold water and whisk briskly for 20 seconds.",
          "4. Pour over clear ice and drink immediately.",
        ],
      },
      { type: "cta", href: "/brew/cold-whisked-matcha", label: "Open the cold-whisked recipe" },
      { type: "cta", href: "/brew/iced-matcha", label: "Compare hot-whisked iced matcha" },
    ],
    faq: [
      {
        q: "Can you shake matcha in a jar with ice instead of whisking?",
        a: "Yes, a tightly sealed jar or shaker bottle works well for iced lattes on the go—just sift first or add a small splash of liquid to shake smooth before adding ice.",
      },
    ],
    relatedSlugs: [
      "iced-matcha-latte-ratios-for-melting-ice",
      "how-to-layer-iced-matcha-drinks",
      "water-temperature-and-water-quality-for-matcha",
    ],
  },
  {
    slug: "iced-matcha-latte-ratios-for-melting-ice",
    title: "Iced matcha latte too watery? Ratios that hold up to melting ice",
    category: "brewing",
    eyebrow: "Lattes",
    dek: "Why using 70 ml of hot water plus ice dilutes your latte—and how a concentrated 3 g shot keeps flavour bright.",
    metaDescription:
      "Fix watery iced matcha lattes with barista ratios: concentrate 3 g matcha in 35–40 ml water, chill the bowl slightly, and adjust milk to ice volume.",
    publishedAt: "2026-03-14",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-iced-pour.webp",
      alt: "Whisked jade-green matcha poured cleanly from a dark bowl over ice in a tall pale cup",
    },
    blocks: [
      {
        type: "callout",
        title: "Barista dilution fix",
        text: "Whisk 3 g of matcha in just 35–40 ml of 75°C water (never a full 70–100 ml cup), let it cool for 10 seconds or pour down the inside glass wall onto 150 ml cold milk over large ice cubes.",
      },
      {
        type: "p",
        text: "When you pour hot 75°C tea directly onto crushed ice and cold milk, ice melts immediately and adds another 40 ml of plain water to your glass. Tightening the initial water shot solves dilution immediately.",
      },
      {
        type: "h2",
        text: "Fixing watery iced lattes by ratio",
      },
      {
        type: "table",
        caption: "Iced matcha latte dilution comparison",
        headers: ["Variable", "Watery latte", "Balanced latte"],
        rows: [
          ["Matcha dose", "1.5–2 g", "2.5–3 g"],
          ["Whisking water", "80–100 ml", "35–40 ml concentrated shot"],
          ["Ice", "Small crushed ice (melts fast)", "Large solid cubes in chilled milk"],
          ["Cold milk", "220 ml+", "140–160 ml"],
        ],
      },
      { type: "cta", href: "/brew/iced-matcha-latte", label: "Make our iced matcha latte" },
      { type: "cta", href: "/journal/how-to-layer-iced-matcha-drinks", label: "Layer iced matcha drinks" },
    ],
    faq: [
      {
        q: "Should I pour milk into matcha or matcha over milk?",
        a: "For clean temperature control and layered presentation, add ice and cold milk to the glass first, then slowly pour your whisked matcha shot on top.",
      },
    ],
    relatedSlugs: [
      "how-to-layer-iced-matcha-drinks",
      "cold-whisked-and-cold-brew-matcha",
      "why-matcha-latte-looks-dull-or-brownish",
    ],
  },
  {
    slug: "how-to-layer-iced-matcha-drinks",
    title: "How to layer iced matcha drinks cleanly with milk and fruit",
    category: "brewing",
    eyebrow: "Recipes",
    dek: "Density, ice placement, and thick whisked shots—how to keep oat milk, strawberry purée, and matcha layers distinct.",
    metaDescription:
      "Keep iced strawberry matcha lattes and layered iced drinks distinct: use density order, solid ice barriers, and a concentrated 35 ml matcha shot.",
    publishedAt: "2026-03-06",
    readMinutes: 4,
    hero: {
      src: "/images/brew/method-latte.webp",
      alt: "A calm matcha latte beside a whisked jade matcha shot and porcelain milk pitcher",
    },
    blocks: [
      {
        type: "callout",
        title: "Density order",
        text: "Liquid density creates clean layers automatically: thickest and sweetest at the bottom (fruit purée or syrup), cold milk in the middle over packed ice, and a light, slightly aerated matcha shot poured slowly over the top ice cubes.",
      },
      {
        type: "p",
        text: "If your emerald matcha layer sinks straight through the milk and muddies a strawberry purée, either your ice didn't cushion the pour or your matcha shot was too diluted.",
      },
      {
        type: "h2",
        text: "Four steps to clean layers",
      },
      {
        type: "list",
        items: [
          "1. Base layer: Spoon fruit purée or simple syrup onto the bottom of a chilled glass.",
          "2. Ice cushion: Fill the glass 3/4 full with solid ice cubes so pouring liquid hits ice instead of plunging downward.",
          "3. Milk middle: Pour cold oat or dairy milk gently to leave 3 cm at the rim.",
          "4. Top shot: Pour your 35–40 ml concentrated whisked matcha slowly over the back of a spoon or straight onto a top ice cube.",
        ],
      },
      { type: "cta", href: "/brew/strawberry-matcha-latte", label: "Try the strawberry matcha latte recipe" },
      { type: "cta", href: "/products/ritual-preparation-set", label: "Pour cleanly with our spouted chawan" },
    ],
    faq: [
      {
        q: "Do you stir a layered matcha latte before drinking?",
        a: "Yes—layers make pouring visually clean and keep milk chilled, then stir gently with a straw or spoon once before sipping so sweetness and tea balance.",
      },
    ],
    relatedSlugs: [
      "iced-matcha-latte-ratios-for-melting-ice",
      "spouted-katakuchi-vs-traditional-chawan",
      "cold-whisked-and-cold-brew-matcha",
    ],
  },
  {
    slug: "baking-with-matcha-and-hojicha",
    title: "Baking and cooking with matcha and hojicha — and why matcha fades",
    category: "brewing",
    eyebrow: "Kitchen",
    dek: "Why bright green cake batter browns in the oven, how to protect colour in frostings, and why hojicha thrives under heat.",
    metaDescription:
      "Bake better with matcha and roasted hojicha: understand why oven heat and light fade matcha green, and pick no-bake creams vs. baked cakes.",
    publishedAt: "2026-02-26",
    readMinutes: 5,
    hero: {
      src: "/images/brew/method-hojicha-latte.webp",
      alt: "Song-style painting of warm roasted tea beside autumn pastries by a moon-gate window",
    },
    blocks: [
      {
        type: "callout",
        title: "Why baked matcha dulls",
        text: "Heat above 160°C, baking soda alkalinity, and oven light break down delicate green chlorophyll into olive-brown. For vivid green desserts, fold matcha into no-bake creams, glazes, and cheesecakes; for high-heat cookies and sponges, roasted hojicha thrives and grows even richer.",
      },
      {
        type: "p",
        text: "Many home bakers spend extra on delicate first-harvest ceremonial matcha expecting neon-green sponge cakes, only to pull golden-olive loaves from the oven. Understanding leaf chemistry saves both budget and disappointment.",
      },
      {
        type: "h2",
        text: "Which tea to use in the oven vs. no-bake creams",
      },
      {
        type: "table",
        caption: "Choosing matcha or hojicha by dessert type",
        headers: ["Dessert", "Best choice", "Tip"],
        rows: [
          ["No-bake tiramisu, whipped cream, white chocolate ganache", "Matcha (01–03)", "Keeps vivid green with zero oven heat"],
          ["Baked sponge, cookies, financiers", "Matcha (01 Mist / 02 Dew) or Roasted Hojicha", "Bake lower (160–170°C) and sift powder thoroughly into dry flour"],
          ["Caramel puddings, choux pastry, brownies", "Roasted Hojicha", "Caramel notes deepen cleanly under high oven heat"],
        ],
      },
      { type: "cta", href: "/products/roasted-hojicha", label: "Bake with Roasted Hojicha" },
      { type: "cta", href: "/journal/what-is-hojicha", label: "Learn more about hojicha" },
    ],
    faq: [
      {
        q: "Should I bake with expensive ceremonial matcha?",
        a: "Usually no. Subtle spring umami disappears behind butter, flour, and sugar—save ceremonial matcha for bowls and lattes, and use culinary/café grades or roasted hojicha for baking.",
      },
    ],
    relatedSlugs: [
      "what-is-hojicha",
      "how-matcha-is-graded",
      "why-matcha-latte-looks-dull-or-brownish",
    ],
  },
]
