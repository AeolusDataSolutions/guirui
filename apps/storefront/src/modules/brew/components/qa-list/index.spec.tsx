import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import QaList from "./index"

const items = [
  { q: "Why is it bitter?", a: "The water was too hot." },
  { q: "Why is it clumpy?", a: "Sift the powder first." },
]

describe("QaList", () => {
  it("renders one details element per item with its question as summary", () => {
    const { container } = render(<QaList items={items} />)
    expect(container.querySelectorAll("details")).toHaveLength(2)
    const summaries = container.querySelectorAll("summary")
    expect(summaries[0]).toHaveTextContent("Why is it bitter?")
    expect(summaries[1]).toHaveTextContent("Why is it clumpy?")
  })

  it("keeps answers in the DOM", () => {
    render(<QaList items={items} />)
    expect(screen.getByText("The water was too hot.")).toBeInTheDocument()
    expect(screen.getByText("Sift the powder first.")).toBeInTheDocument()
  })

  it("renders nothing for an empty list", () => {
    const { container } = render(<QaList items={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
