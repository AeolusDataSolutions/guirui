import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { methodPath, PREP_METHODS } from "@lib/preparation"
import MethodSection from "./index"

describe("MethodSection", () => {
  const m = PREP_METHODS.usucha

  it("has the method id as anchor", () => {
    const { container } = render(<MethodSection method={m} />)
    expect(container.querySelector(`section#${m.id}`)).not.toBeNull()
  })

  it("renders heading, summary and when to drink", () => {
    render(<MethodSection method={m} />)
    expect(
      screen.getByRole("heading", { level: 2, name: `${m.name} · ${m.gloss}` })
    ).toBeInTheDocument()
    expect(screen.getByText(m.summary)).toBeInTheDocument()
    expect(screen.getByText(m.whenToDrink)).toBeInTheDocument()
    expect(screen.getByText(`Best with: ${m.bestWith}`)).toBeInTheDocument()
  })

  it("renders all steps and tips", () => {
    render(<MethodSection method={m} />)
    for (const s of m.steps) expect(screen.getByText(s.body)).toBeInTheDocument()
    for (const t of m.tips) expect(screen.getByText(t)).toBeInTheDocument()
  })

  it("links to the full guide page", () => {
    render(<MethodSection method={m} />)
    expect(screen.getByRole("link", { name: /full guide/i })).toHaveAttribute(
      "href",
      `/us${methodPath(m.id)}`
    )
  })
})
