import { TROUBLESHOOTING } from "./troubleshooting.ts"

export type PrepMethodId =
  | "usucha"
  | "koicha"
  | "iced-matcha"
  | "matcha-latte"
  | "hojicha-latte"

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
    alt: "A russet hojicha latte by a moon-gate window on an autumn evening",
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
    alt: "Whisking amber-brown roasted hojicha in a brown tea bowl at dusk",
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
} as const satisfies Record<string, Illustration>

const I = PREP_ILLUSTRATIONS

export const PREP_METHOD_ORDER: PrepMethodId[] = [
  "usucha",
  "koicha",
  "iced-matcha",
  "matcha-latte",
  "hojicha-latte",
]

export const PREP_METHODS: Record<PrepMethodId, PrepMethod> = {
  usucha: {
    id: "usucha",
    name: "Usucha",
    gloss: "thin tea",
    summary: "The everyday bowl: bright, smooth and topped with a fine foam.",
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
    name: "Koicha",
    gloss: "thick tea",
    summary: "Twice the matcha, half the water: slow, glossy and concentrated.",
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
      { q: "How is it different from usucha?", a: "It uses twice the matcha and half the water, so it is thicker and slower to drink." },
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
    name: "Hojicha latte",
    gloss: "evening, low caffeine",
    summary:
      "Roasted hojicha with steamed milk: warm, toasty and low in caffeine.",
    metaDescription:
      "How to make a roasted hojicha latte: whisk 2–3 g sifted hojicha with 30 ml water at 80°C into a smooth paste, then top with 150 ml steamed milk.",
    whenToDrink: "After dinner, or late in the day.",
    temperature: "evening",
    kind: "hojicha",
    bestWith: "Roasted Hojicha",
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
      "A little honey brings out the caramel notes.",
      "To drink it straight, top the paste with 120ml of hot water instead of milk.",
    ],
    faq: [
      { q: "Is hojicha matcha?", a: "No. Hojicha is roasted green tea, ground to a powder. It is low in caffeine." },
      { q: "Can I drink it without milk?", a: "Yes. Top the paste with 120ml of hot water instead of milk." },
      { q: "Why not boiling water?", a: "Hojicha is made with water around 80°C. Let boiled water rest a few minutes first." },
    ],
    troubleshooting: [
      { q: "Why is it gritty?", a: "Sift the hojicha first, and whisk a smooth paste before adding the milk." },
      { q: "It tastes weak.", a: "Use the full 3 g of hojicha." },
    ],
    totalTime: "PT3M",
    recipeYield: "1 cup",
    related: ["matcha-latte", "usucha"],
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
