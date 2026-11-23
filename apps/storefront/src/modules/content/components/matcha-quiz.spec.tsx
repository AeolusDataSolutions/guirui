import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import MatchaQuiz, { QuizGrade } from "./matcha-quiz"

vi.mock("@lib/klaviyo", () => ({ track: vi.fn() }))
vi.mock("@modules/marketing/components/newsletter-form", () => ({
  default: () => <div data-testid="newsletter" />,
}))

const grade = (level: number, over: Partial<QuizGrade> = {}): QuizGrade => ({
  level,
  name: `Grade ${level}`,
  handle: `grade-${level}`,
  subtitle: "Sub",
  description: `Description ${level}`,
  ...over,
})

const grades: QuizGrade[] = [
  grade(1, { use: ["latte"], kind: "matcha" }),
  grade(3, { use: ["usucha"], kind: "matcha" }),
  grade(5, { use: ["koicha"], kind: "matcha" }),
  grade(6, { use: ["latte"], kind: "hojicha" }),
  grade(2),
]

async function answer(drink: string, taste: string, budget: string) {
  const user = userEvent.setup()
  await user.click(screen.getByTestId(`quiz-option-${drink}`))
  await user.click(screen.getByTestId(`quiz-option-${taste}`))
  await user.click(screen.getByTestId(`quiz-option-${budget}`))
}

describe("MatchaQuiz result", () => {
  it("links a latte grade to the matcha latte guide", async () => {
    render(<MatchaQuiz grades={grades} />)
    await answer("latte", "bold", "value")
    expect(screen.getByText("How to prepare it:")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /matcha latte guide/i })).toHaveAttribute(
      "href",
      "/us/brew/matcha-latte"
    )
  })

  it("links a straight-water grade to the usucha guide", async () => {
    render(<MatchaQuiz grades={grades} />)
    await answer("straight", "balanced", "mid")
    expect(screen.getByRole("link", { name: /usucha guide/i })).toHaveAttribute(
      "href",
      "/us/brew/usucha"
    )
  })

  it("links the hojicha grade to the hojicha latte guide", async () => {
    render(<MatchaQuiz grades={grades} />)
    await answer("evening", "balanced", "mid")
    expect(screen.getByRole("link", { name: /hojicha latte guide/i })).toHaveAttribute(
      "href",
      "/us/brew/hojicha-latte"
    )
  })

  it("hides the guide line when the grade has no kind", async () => {
    render(<MatchaQuiz grades={grades} />)
    await answer("latte", "balanced", "mid")
    expect(screen.getByTestId("quiz-result")).toBeInTheDocument()
    expect(screen.queryByText("How to prepare it:")).toBeNull()
  })
})
