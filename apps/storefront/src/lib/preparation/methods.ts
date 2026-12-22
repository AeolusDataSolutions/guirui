import { TROUBLESHOOTING } from "./troubleshooting.ts"

export type PrepMethodId =
  | "usucha"
  | "koicha"
  | "iced-matcha"
  | "matcha-latte"
  | "hojicha-latte"
  | "cold-whisked-matcha"
  | "iced-matcha-latte"
  | "strawberry-matcha-latte"
  | "iced-hojicha-latte"

export type PrepTemperature = "hot" | "iced" | "latte" | "evening"

export type PrepQA = { q: string; a: string }

export type Range = number | [number, number]

export type Illustration = { src: string; alt: string }

export type PrepStep = {
  title: string
  grams?: Range
  scoop?: string
  waterMl?: Range
  tempC?: number
  seconds?: Range
  milkMl?: number
  body: string
  illustration?: Illustration
}

export type PrepMethod = {
  id: PrepMethodId
  name: string
  gloss: string
  summary: string
  metaDescription: string
  whenToDrink: string
  temperature: PrepTemperature
  kind: "matcha" | "hojicha"
  bestWith: string
  publishedAt?: string
  updatedAt: string
  illustration: Illustration
  steps: PrepStep[]
  tips: string[]
  faq: PrepQA[]
  troubleshooting: PrepQA[]
  totalTime: string
  recipeYield: string
  related: PrepMethodId[]
}

export const PREP_ILLUSTRATIONS = {
  hero: {
    src: "/images/brew/hero-brew.webp",
    alt: "A Song-style painting of Fanjing Mountain's split summit above shaded tea terraces, with a scholar whisking matcha in a pavilion",
  },
  sift: {
    src: "/images/brew/step-1-sift.webp",
    alt: "Hands sifting bright green matcha through a fine sieve into a dark tea bowl",
  },
  pour: {
    src: "/images/brew/step-2-pour.webp",
    alt: "Hot water poured from a slender porcelain ewer into a tea bowl of matcha powder",
  },
  whisk: {
    src: "/images/brew/step-3-whisk.webp",
    alt: "A bamboo whisk frothing jade-green matcha in a dark tea bowl",
  },
  usucha: {
    src: "/images/brew/method-usucha.webp",
    alt: "A bowl of frothy usucha beside a bamboo whisk, osmanthus cakes and a plum blossom branch",
  },
  koicha: {
    src: "/images/brew/method-koicha.webp",
    alt: "An elderly tea master holding a bowl of thick koicha in both hands",
  },
  iced: {
    src: "/images/brew/method-iced.webp",
    alt: "A glass of iced matcha on a terrace beside a lotus pond",
  },
  latte: {
    src: "/images/brew/method-latte.webp",
    alt: "A matcha latte with a leaf pattern, a whisked matcha shot and a small milk pitcher",
  },
  hojicha: {
    src: "/images/brew/method-hojicha-latte.webp",
    alt: "A golden light-roast hojicha latte by a moon-gate window on an autumn evening",
  },
  koichaKnead: {
    src: "/images/brew/step-koicha-knead.webp",
    alt: "Hands kneading thick, glossy koicha with a bamboo whisk in a dark tea bowl, with no foam",
  },
  icedPour: {
    src: "/images/brew/step-iced-pour.webp",
    alt: "Whisked matcha poured from a dark tea bowl over ice in a tall, pale porcelain cup",
  },
  latteMilk: {
    src: "/images/brew/step-latte-milk.webp",
    alt: "Warm milk poured from a white porcelain ewer into whisked matcha in a celadon cup",
  },
  hojichaWhisk: {
    src: "/images/brew/step-hojicha-whisk.webp",
    alt: "Whisking bright golden-green light-roast hojicha in a tea bowl at dusk",
  },
  toolsCare: {
    src: "/images/brew/tools-care.webp",
    alt: "A bamboo whisk drying upright on a porcelain whisk rest beside a bamboo scoop on linen",
  },
  diancha: {
    src: "/images/brew/journal-diancha.webp",
    alt: "Song dynasty scholars whisking and comparing powdered tea in dark bowls in a pine garden",
  },
  tools: {
    src: "/images/brew/tools.webp",
    alt: "Matcha tools laid out on a low table: bamboo whisk, bamboo scoop, sieve, tea bowl, whisk rest, ewer and tea caddy",
  },
  coldWhisked: {
    src: "/images/brew/method-cold-whisked-matcha.webp",
    alt: "A glass of cold-whisked jade-green matcha on a stone terrace beside a lotus pond",
  },
  icedLatte: {
    src: "/images/brew/method-iced-matcha-latte.webp",
    alt: "Whisked jade-green matcha poured from a dark bowl over ice and chilled milk",
  },
  strawberryLatte: {
    src: "/images/brew/method-strawberry-matcha-latte.webp",
    alt: "A layered matcha latte beside a whisked matcha shot and a small milk pitcher",
  },
  icedHojichaLatte: {
    src: "/images/brew/method-iced-hojicha-latte.webp",
    alt: "Whisking bright golden-green light-roast hojicha in a bowl for an iced latte",
  },
} as const satisfies Record<string, Illustration>

const I = PREP_ILLUSTRATIONS

export const PREP_METHOD_ORDER: PrepMethodId[] = [
  "usucha",
  "koicha",
  "iced-matcha",
  "matcha-latte",
  "hojicha-latte",
  "cold-whisked-matcha",
  "iced-matcha-latte",
  "strawberry-matcha-latte",
  "iced-hojicha-latte",
]

export const PREP_METHODS: Record<PrepMethodId, PrepMethod> = {
  usucha: {
    id: "usucha",
    updatedAt: "2026-12-09",
    name: "Usucha",
    gloss: "thin tea",
    summary:
      "Usucha is thin matcha, the lighter way to drink it straight. Sift 2 g into a bowl, add 70 mL of water at 75°C (167°F), then whisk briskly for 15–20 seconds. Look for a layer of fine bubbles rather than a tall cap of foam.",
    metaDescription:
      "How to whisk usucha, the everyday bowl of ceremonial matcha: 2 g sifted matcha, 70 ml hot water at 75°C, and 15–20 seconds of brisk whisking.",
    whenToDrink: "Any time you want a clean lift. Lovely with something sweet.",
    temperature: "hot",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    illustration: I.usucha,
    steps: [
      {
        title: "Sift",
        grams: 2,
        scoop: "1 heaped bamboo scoop",
        body: "Sift into a warm bowl so the powder has no lumps.",
        illustration: I.sift,
      },
      {
        title: "Pour",
        waterMl: 70,
        tempC: 75,
        body: "Add hot water, never boiling. Let boiled water rest a few minutes first.",
        illustration: I.pour,
      },
      {
        title: "Whisk",
        seconds: [15, 20],
        body: "Whisk quickly in a W-shape until a fine foam forms.",
        illustration: I.whisk,
      },
    ],
    tips: [
      "Warm the bowl with hot water first, then pour it out.",
      "Lift the whisk slowly through the foam at the end to break up large bubbles.",
      "Drink it soon after whisking, while the foam is fresh.",
    ],
    faq: [
      { q: "Do I need a bamboo whisk?", a: "A bamboo whisk gives the finest foam. A small handheld milk frother also works, though the foam is coarser." },
      { q: "Why not boiling water?", a: "Boiling water can make matcha taste bitter. Let boiled water rest a few minutes first, then pour." },
      { q: "How long should I whisk?", a: "Whisk quickly in a W-shape for 15–20 seconds, until a fine foam forms." },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT2M",
    recipeYield: "1 bowl",
    related: ["koicha", "iced-matcha"],
  },
  koicha: {
    id: "koicha",
    updatedAt: "2026-12-09",
    name: "Koicha",
    gloss: "thick tea",
    summary:
      "Koicha is thick matcha. Sift 4 g into a bowl and slowly work in 30–40 mL of water at 70°C (158°F) with a bamboo whisk. The tea is ready when it is glossy and pours in a slow ribbon, with little or no foam.",
    metaDescription:
      "How to knead koicha, thick ceremonial matcha: 4 g sifted matcha with 30–40 ml water at 70°C worked slowly into a glossy, concentrated bowl.",
    whenToDrink: "A quiet moment, when you want to taste the leaf in full.",
    temperature: "hot",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    illustration: I.koicha,
    steps: [
      {
        title: "Sift",
        grams: 4,
        scoop: "2 heaped bamboo scoops",
        body: "Sift into a warm bowl.",
        illustration: I.sift,
      },
      {
        title: "Pour",
        waterMl: [30, 40],
        tempC: 70,
        body: "Add just enough water to cover the powder.",
        illustration: I.pour,
      },
      {
        title: "Knead",
        body: "Knead slowly with the whisk, without foaming, into a glossy, thick tea.",
        illustration: I.koichaKnead,
      },
    ],
    tips: [
      "Whisk slowly to keep the texture smooth and glossy.",
      "Move the whisk slowly back and forth instead of whisking fast.",
    ],
    faq: [
      { q: "Why no foam?", a: "Koicha is kneaded, not whisked. Moving the whisk slowly keeps it glossy and thick instead of foamy." },
      { q: "Which tea for koicha?", a: "Use Ceremonial Matcha. The concentrated bowl brings out its creamy texture." },
      { q: "How is it different from usucha?", a: "Our koicha uses 4 g and 30–40 mL of water, compared with 2 g and 70 mL for usucha. It is kneaded slowly rather than whisked briskly." },
    ],
    troubleshooting: [
      { q: "Why are there lumps?", a: "Sift the powder every time, straight into the bowl. Then add the water gradually and work it in." },
      { q: "It is too thick to move the whisk.", a: "Add water a little at a time, staying within the 30–40 ml range." },
      { q: "It foamed.", a: "You whisked too fast. Knead slowly back and forth instead." },
    ],
    totalTime: "PT3M",
    recipeYield: "1 bowl",
    related: ["usucha", "matcha-latte"],
  },
  "iced-matcha": {
    id: "iced-matcha",
    updatedAt: "2026-12-06",
    name: "Iced matcha",
    gloss: "whisked, over ice",
    summary:
      "Whisk a bowl of usucha, then pour it over ice for a crisp, refreshing glass.",
    metaDescription:
      "How to make iced matcha without clumps: whisk 2 g sifted ceremonial matcha in 70 ml hot water at 75°C, then pour straight over a glass of ice.",
    whenToDrink: "Warm afternoons.",
    temperature: "iced",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    illustration: I.iced,
    steps: [
      {
        title: "Sift",
        grams: 2,
        scoop: "1 heaped bamboo scoop",
        body: "Sift into a warm bowl.",
        illustration: I.sift,
      },
      {
        title: "Pour",
        waterMl: 70,
        tempC: 75,
        body: "Add hot water, never boiling.",
        illustration: I.pour,
      },
      {
        title: "Whisk",
        seconds: [15, 20],
        body: "Whisk quickly in a W-shape until smooth and foamy.",
        illustration: I.whisk,
      },
      {
        title: "Pour over ice",
        body: "Pour straight over a glass full of ice and stir once.",
        illustration: I.icedPour,
      },
    ],
    tips: [
      "Whisk with hot water first. Powder whisked straight into cold water clumps more easily.",
    ],
    faq: [
      { q: "Can I whisk with cold water?", a: "Whisk with hot water first. Powder whisked straight into cold water clumps more easily." },
      { q: "Why not boiling water?", a: "Boiling water can make matcha taste bitter. Let boiled water rest a few minutes first, then pour." },
      { q: "Do I need a bamboo whisk?", a: "A bamboo whisk gives the finest foam. A small handheld milk frother also works, though the foam is coarser." },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT3M",
    recipeYield: "1 glass",
    related: ["usucha", "matcha-latte"],
  },
  "matcha-latte": {
    id: "matcha-latte",
    updatedAt: "2026-12-06",
    name: "Matcha latte",
    gloss: "hot or iced",
    summary:
      "A smooth matcha shot topped with milk: creamy, gentle and easy to love.",
    metaDescription:
      "How to make a hot or iced matcha latte: whisk 2–3 g sifted ceremonial matcha with 40 ml hot water into a smooth shot, then top with 180 ml milk.",
    whenToDrink: "Mornings, or whenever you want something comforting.",
    temperature: "latte",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    illustration: I.latte,
    steps: [
      {
        title: "Sift",
        grams: [2, 3],
        body: "Sift into a bowl or cup.",
        illustration: I.sift,
      },
      {
        title: "Whisk a shot",
        waterMl: 40,
        tempC: 75,
        body: "Whisk with a little hot water into a smooth shot.",
        illustration: I.whisk,
      },
      {
        title: "Add milk",
        milkMl: 180,
        body: "Pour over steamed milk, or over ice and cold milk.",
        illustration: I.latteMilk,
      },
    ],
    tips: ["Sweeten lightly if you like.", "Oat milk is a favourite."],
    faq: [
      { q: "Hot or iced?", a: "Either. Pour over steamed milk, or over ice and cold milk." },
      { q: "Which milk?", a: "Oat milk is a favourite, but use whichever milk you like." },
      { q: "Do I need a bamboo whisk?", a: "A bamboo whisk gives the finest foam. A small handheld milk frother also works, though the foam is coarser." },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT3M",
    recipeYield: "1 cup",
    related: ["iced-matcha", "hojicha-latte"],
  },
  "hojicha-latte": {
    id: "hojicha-latte",
    updatedAt: "2026-12-14",
    name: "Hojicha latte",
    gloss: "evening, low caffeine",
    summary:
      "Light-roast hojicha with steamed milk: bright golden-green, gently toasty, and low in caffeine with fresh green-tea character.",
    metaDescription:
      "How to make a light-roast hojicha latte: whisk 2–3 g sifted hojicha with 30 ml water at 80°C into a smooth paste, then top with 150 ml steamed milk.",
    whenToDrink: "After dinner, or late in the day.",
    temperature: "evening",
    kind: "hojicha",
    bestWith: "Light-Roast Hojicha",
    illustration: I.hojicha,
    steps: [
      {
        title: "Sift",
        grams: [2, 3],
        body: "Sift the hojicha into a cup or bowl.",
      },
      {
        title: "Make a paste",
        waterMl: 30,
        tempC: 80,
        body: "Whisk with hot water into a smooth paste.",
        illustration: I.hojichaWhisk,
      },
      {
        title: "Add milk",
        milkMl: 150,
        body: "Top with steamed milk.",
        illustration: I.hojicha,
      },
    ],
    tips: [
      "A little honey brings out the warm toasted-grain and nutty notes.",
      "To drink it straight, top the paste with 120ml of hot water instead of milk.",
    ],
    faq: [
      { q: "Is hojicha matcha?", a: "No. Light-roast hojicha is lightly roasted green tea, ground to a bright golden-green powder. It is naturally lower in caffeine while keeping the character of green tea." },
      { q: "Can I drink it without milk?", a: "Yes. Top the paste with 120ml of hot water instead of milk." },
      { q: "Why not boiling water?", a: "Hojicha is made with water around 80°C. Let boiled water rest a few minutes first." },
    ],
    troubleshooting: [
      { q: "Why is it gritty?", a: "Sift the hojicha first, and whisk a smooth paste before adding the milk." },
      { q: "It tastes weak.", a: "Use the full 3 g of hojicha." },
    ],
    totalTime: "PT3M",
    recipeYield: "1 cup",
    related: ["matcha-latte", "iced-hojicha-latte"],
  },
  "cold-whisked-matcha": {
    id: "cold-whisked-matcha",
    updatedAt: "2026-12-07",
    name: "Cold-whisked matcha",
    gloss: "whisked cold, no hot water",
    summary:
      "Matcha whisked straight in cold water for a crisp, mellow glass with soft astringency.",
    metaDescription:
      "How to make cold-whisked matcha without hot water: sift 2 g ceremonial matcha, work a 20 ml cold paste smooth, whisk with 60 ml cold water, pour over ice.",
    whenToDrink: "Hot afternoons when you want light, refreshing tea without boiling water.",
    temperature: "iced",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    publishedAt: "2026-10-12",
    illustration: I.coldWhisked,
    steps: [
      {
        title: "Sift",
        grams: 2,
        scoop: "1 heaped bamboo scoop",
        body: "Sift straight into a bowl so cold water can wet every grain.",
        illustration: I.sift,
      },
      {
        title: "Make a cold paste",
        waterMl: 20,
        body: "Add a small splash of cold water and whisk into a smooth, glossy paste.",
        illustration: I.whisk,
      },
      {
        title: "Whisk and ice",
        waterMl: 60,
        seconds: [20, 25],
        body: "Add remaining cold water, whisk briskly for 20 seconds, and pour over ice.",
        illustration: I.icedPour,
      },
    ],
    tips: [
      "Always whisk a 20 ml paste first—dumping a full glass of cold water over dry matcha creates stubborn lumps.",
    ],
    faq: [
      {
        q: "Does cold-whisked matcha taste less bitter?",
        a: "Yes. Cold water extracts fewer brisk catechins than hot water, giving a lighter, crisp finish.",
      },
      {
        q: "Do I still need to sift?",
        a: "Even more so than with hot water—sifting breaks static clumps before cold water touches the powder.",
      },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT3M",
    recipeYield: "1 glass",
    related: ["iced-matcha", "iced-matcha-latte"],
  },
  "iced-matcha-latte": {
    id: "iced-matcha-latte",
    updatedAt: "2026-12-07",
    name: "Iced matcha latte",
    gloss: "concentrated shot over cold milk",
    summary:
      "A dense 3 g matcha shot poured over solid ice cubes and cold milk so flavour stays vivid.",
    metaDescription:
      "How to make an iced matcha latte that never tastes watery: whisk 3 g matcha in 40 ml hot water at 75°C, then pour gently over solid ice and cold milk.",
    whenToDrink: "Warm mornings or afternoon pick-me-ups.",
    temperature: "latte",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    publishedAt: "2026-09-02",
    illustration: I.icedLatte,
    steps: [
      {
        title: "Sift",
        grams: 3,
        body: "Sift 3 g matcha into a spouted bowl for rich green colour against milk.",
        illustration: I.sift,
      },
      {
        title: "Whisk a tight shot",
        waterMl: 40,
        tempC: 75,
        seconds: [15, 20],
        body: "Whisk briskly with 40 ml water into a concentrated shot.",
        illustration: I.whisk,
      },
      {
        title: "Pour over ice and milk",
        milkMl: 150,
        body: "Fill a glass with large ice cubes and cold milk, then pour the shot slowly on top.",
        illustration: I.icedPour,
      },
    ],
    tips: [
      "Use large solid ice cubes instead of crushed ice so your drink stays crisp rather than diluted.",
    ],
    faq: [
      {
        q: "Why use 3 g instead of 2 g for an iced latte?",
        a: "Cold milk and melting ice soften flavour, so an extra gram keeps jade colour and umami clear to the last sip.",
      },
      {
        q: "Which milk works best?",
        a: "Unsweetened oat milk or whole dairy milk complements the creamy body of first-harvest matcha.",
      },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT3M",
    recipeYield: "1 glass",
    related: ["matcha-latte", "strawberry-matcha-latte"],
  },
  "strawberry-matcha-latte": {
    id: "strawberry-matcha-latte",
    updatedAt: "2026-12-07",
    name: "Strawberry matcha latte",
    gloss: "layered fruit, cold milk & matcha",
    summary:
      "Crushed strawberry purée, chilled milk over packed ice, and a vivid green matcha shot on top.",
    metaDescription:
      "Make a layered strawberry matcha latte at home: crushed strawberry base, chilled milk over solid ice cubes, and a 40 ml whisked ceremonial matcha shot.",
    whenToDrink: "Sunny weekends or afternoon treats.",
    temperature: "latte",
    kind: "matcha",
    bestWith: "Ceremonial Matcha",
    publishedAt: "2026-07-24",
    illustration: I.strawberryLatte,
    steps: [
      {
        title: "Layer berry and milk",
        milkMl: 150,
        body: "Spoon crushed strawberries into a glass, pack with ice cubes, and pour cold milk gently.",
        illustration: I.latteMilk,
      },
      {
        title: "Whisk the matcha shot",
        grams: 3,
        waterMl: 40,
        tempC: 75,
        seconds: [15, 20],
        body: "Sift matcha and whisk with 40 ml warm water into a glossy emerald shot.",
        illustration: I.whisk,
      },
      {
        title: "Float on top",
        body: "Pour slowly over a top ice cube so the green tea floats cleanly over the white milk layer.",
        illustration: I.icedPour,
      },
    ],
    tips: [
      "Keep the ice level high enough that the matcha pour lands on ice rather than plunging into the milk.",
    ],
    faq: [
      {
        q: "Why did my green layer mix immediately into the strawberry base?",
        a: "Using too few ice cubes or pouring hot diluted tea fast causes layers to mix. Pack solid ice high and pour slowly over a cube.",
      },
      {
        q: "Should I sweeten the strawberries?",
        a: "Ripe berries crushed lightly with a teaspoon of sugar or honey balance the savoury matcha cleanly.",
      },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT4M",
    recipeYield: "1 glass",
    related: ["iced-matcha-latte", "matcha-latte"],
  },
  "iced-hojicha-latte": {
    id: "iced-hojicha-latte",
    updatedAt: "2026-12-14",
    name: "Iced hojicha latte",
    gloss: "evening, light-roast & chilled",
    summary:
      "Light-roast hojicha whisked into a bright golden shot and poured over chilled milk and ice.",
    metaDescription:
      "How to make an iced light-roast hojicha latte: whisk 3 g light-roast hojicha with 30 ml 80°C water into a smooth paste, then pour over ice and milk.",
    whenToDrink: "Warm afternoons and evenings when you want gentle toasted warmth and fresh tea character.",
    temperature: "evening",
    kind: "hojicha",
    bestWith: "Light-Roast Hojicha",
    publishedAt: "2026-06-15",
    illustration: I.icedHojichaLatte,
    steps: [
      {
        title: "Sift",
        grams: 3,
        body: "Sift light-roast hojicha into a bowl.",
        illustration: I.sift,
      },
      {
        title: "Make a golden paste",
        waterMl: 30,
        tempC: 80,
        body: "Whisk thoroughly with 30 ml hot water until completely smooth.",
        illustration: I.hojichaWhisk,
      },
      {
        title: "Pour over ice and milk",
        milkMl: 150,
        body: "Pour slowly over ice cubes and cold oat or dairy milk.",
        illustration: I.icedPour,
      },
    ],
    tips: [
      "A drop of maple syrup or honey pairs naturally with light-roast hojicha's warm grain and gentle nutty notes.",
    ],
    faq: [
      {
        q: "Is an iced hojicha latte low in caffeine?",
        a: "Yes. Roasting green tea naturally lowers caffeine, making hojicha comfortable late in the day.",
      },
      {
        q: "Can I whisk hojicha directly into cold milk?",
        a: "Whisking a small 30 ml hot-water paste first dissolves the roasted powder cleanly with zero grittiness.",
      },
    ],
    troubleshooting: TROUBLESHOOTING,
    totalTime: "PT3M",
    recipeYield: "1 glass",
    related: ["hojicha-latte", "iced-matcha-latte"],
  },
}

export function isPrepMethodId(value: string): value is PrepMethodId {
  return Object.hasOwn(PREP_METHODS, value)
}

export function methodPath(id: PrepMethodId): string {
  return `/brew/${id}`
}

export type MethodSelection = { method: PrepMethod; recommended: boolean }

const USE_TO_METHOD: Record<string, PrepMethodId> = {
  usucha: "usucha",
  koicha: "koicha",
  latte: "matcha-latte",
}

const MATCHA_DEFAULTS: PrepMethodId[] = ["usucha", "iced-matcha", "matcha-latte"]

export function selectMethods(input: {
  kind?: string
  use?: string[]
}): MethodSelection[] {
  const use = input.use ?? []
  const pick = (id: PrepMethodId, recommended: boolean): MethodSelection => ({
    method: PREP_METHODS[id],
    recommended,
  })

  switch (input.kind) {
    case "hojicha":
      return [pick("hojicha-latte", use.includes("latte"))]
    case "matcha": {
      const recommended: PrepMethodId[] = []
      for (const u of use) {
        const id = USE_TO_METHOD[u]
        if (id && !recommended.includes(id)) recommended.push(id)
      }
      const rest = MATCHA_DEFAULTS.filter((id) => !recommended.includes(id))
      return [
        ...recommended.map((id) => pick(id, true)),
        ...rest.map((id) => pick(id, false)),
      ]
    }
    default:
      return []
  }
}

export function formatRange(r: Range, unit: string): string {
  return typeof r === "number"
    ? `${r} ${unit}`
    : `${r[0]}–${r[1]} ${unit}`
}

export function cToF(c: number): number {
  return Math.round((c * 9) / 5 + 32)
}

export function formatTemp(c: number): string {
  return `${c}°C / ${cToF(c)}°F`
}
