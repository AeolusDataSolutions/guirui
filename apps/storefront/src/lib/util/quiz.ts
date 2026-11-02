/**
 * "Find your matcha" scoring. Kept as a pure function so the mapping from
 * answers to a grade is easy to read and adjust as real tasting data lands.
 */

export type DrinkStyle = "latte" | "straight" | "koicha" | "baking" | "evening"
export type TastePreference = "bold" | "balanced" | "sweet"
export type Budget = "value" | "mid" | "reserve"

export type QuizAnswers = {
  drink: DrinkStyle
  taste: TastePreference
  budget: Budget
}

export const QUIZ_QUESTIONS = [
  {
    key: "drink" as const,
    question: "How will you drink it most often?",
    options: [
      { value: "latte", label: "In lattes", hint: "Hot or iced, with milk" },
      { value: "straight", label: "Whisked with water", hint: "A frothy bowl of usucha" },
      { value: "koicha", label: "Thick koicha", hint: "Slow, rich, ceremonial" },
      { value: "baking", label: "Baking & smoothies", hint: "Colour and flavour in food" },
      { value: "evening", label: "In the evening", hint: "Lower caffeine, cosy" },
    ],
  },
  {
    key: "taste" as const,
    question: "Which taste sounds best?",
    options: [
      { value: "bold", label: "Bold & grassy", hint: "Stands up to milk" },
      { value: "balanced", label: "Balanced", hint: "Fresh, smooth, a little umami" },
      { value: "sweet", label: "Sweet & creamy", hint: "Deep umami, no bitterness" },
    ],
  },
  {
    key: "budget" as const,
    question: "What do you like to spend per bowl?",
    options: [
      { value: "value", label: "Around $1.50", hint: "An everyday habit" },
      { value: "mid", label: "$1.50–$2.50", hint: "A daily treat" },
      { value: "reserve", label: "Whatever it takes", hint: "The best of the harvest" },
    ],
  },
]

const BASE: Record<DrinkStyle, number> = {
  baking: 1,
  latte: 1,
  straight: 3,
  koicha: 5,
  evening: 6,
}

const BUDGET_CAP: Record<Budget, number> = { value: 1, mid: 4, reserve: 5 }

/** Returns a grade level: 1-5 for matcha, 6 for Ember hojicha. */
export function recommendGrade(answers: QuizAnswers): number {
  if (answers.drink === "evening") {
    return 6
  }

  let level = BASE[answers.drink]
  if (answers.taste === "bold") level -= 1
  if (answers.taste === "sweet") level += 1
  if (answers.drink === "latte" && answers.taste !== "bold") level = 2

  return Math.max(1, Math.min(level, BUDGET_CAP[answers.budget], 5))
}
