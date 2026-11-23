import type { PrepQA } from "./methods.ts"

export type TroubleshootingEntry = PrepQA

export const TROUBLESHOOTING: TroubleshootingEntry[] = [
  {
    q: "Why won't my matcha foam?",
    a: "Usually too much water or a slow whisk. Stick to 70ml for usucha and whisk briskly from the wrist in a W-shape, keeping the whisk just off the bottom of the bowl.",
  },
  {
    q: "Why are there lumps?",
    a: "Matcha clumps naturally in the tin. Sift it every time, straight into the bowl.",
  },
  {
    q: "Why does it taste bitter?",
    a: "The water is probably too hot. Use water around 75°C (167°F), never boiling, and whisk for no more than about 20 seconds.",
  },
  {
    q: "It tastes weak or watery.",
    a: "Use a full heaped scoop (2g) and less water. For something richer, try koicha.",
  },
]
