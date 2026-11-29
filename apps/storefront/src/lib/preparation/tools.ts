import type { PrepQA } from "./methods.ts"

export type PrepTool = {
  id: "chasen" | "chashaku" | "sieve" | "chawan" | "ewer"
  name: string
  gloss: string
  purpose: string
}

export const PREP_TOOLS: PrepTool[] = [
  {
    id: "chasen",
    name: "Bamboo whisk (chasen)",
    gloss: "whisk",
    purpose: "Breaks up the powder and builds a fine foam.",
  },
  {
    id: "chashaku",
    name: "Bamboo scoop (chashaku)",
    gloss: "scoop",
    purpose: "Measures a heaped scoop of powder.",
  },
  {
    id: "sieve",
    name: "Fine sieve",
    gloss: "sieve",
    purpose: "Removes lumps before the water goes in.",
  },
  {
    id: "chawan",
    name: "Wide bowl (chawan)",
    gloss: "tea bowl",
    purpose: "Gives the whisk room to move.",
  },
  {
    id: "ewer",
    name: "Kettle or ewer",
    gloss: "kettle or ewer",
    purpose: "Pours hot water gently and with control.",
  },
]

export const WHISK_CARE: { title: string; body: string }[] = [
  { title: "Rinse", body: "Rinse the whisk in warm water only, with no soap." },
  { title: "Reshape", body: "Shake out the water and gently reshape the prongs." },
  { title: "Dry upright", body: "Dry it upright on a whisk rest, away from direct sun." },
  {
    title: "Store and replace",
    body: "Let it dry fully before storing, and replace it when the prongs break.",
  },
]

export const TOOL_SUBSTITUTES: PrepQA[] = [
  {
    q: "What if I have no bamboo whisk?",
    a: "A small handheld milk frother works. The foam is coarser.",
  },
  {
    q: "What if I have no sieve?",
    a: "A fine tea strainer works.",
  },
  {
    q: "What if I have no tea bowl?",
    a: "Any wide bowl with room for the whisk works.",
  },
]
