import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PREP_METHODS } from "@lib/preparation"
import MethodCard from "./index"

describe("MethodCard", () => {
  const m = PREP_METHODS["iced-matcha"]

  it("links to the method guide page", () => {
    render(<MethodCard method={m} />)
    expect(screen.getByRole("link")).toHaveAttribute("href", "/us/brew/iced-matcha")
  })

  it("shows eyebrow, name, gloss, summary and best with", () => {
    render(<MethodCard method={m} />)
    expect(screen.getByText("Iced")).toBeInTheDocument()
    expect(screen.getByText(m.name)).toBeInTheDocument()
    expect(screen.getByText(m.gloss)).toBeInTheDocument()
    expect(screen.getByText(m.summary)).toBeInTheDocument()
    expect(screen.getByText(`Best with: ${m.bestWith}`)).toBeInTheDocument()
  })

  it("renders the illustration", () => {
    render(<MethodCard method={m} />)
    expect(screen.getByRole("img")).toHaveAttribute("alt", m.illustration.alt)
  })

  it("labels evening methods", () => {
    render(<MethodCard method={PREP_METHODS["hojicha-latte"]} />)
    expect(screen.getByText("Evening")).toBeInTheDocument()
  })
})
