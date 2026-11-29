import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import PrepSpecs from "./index"

describe("PrepSpecs", () => {
  it("renders amounts in order with scoop in the grams item", () => {
    const { container } = render(
      <PrepSpecs
        step={{
          title: "x",
          body: "b",
          grams: 2,
          scoop: "1 heaped bamboo scoop",
          waterMl: 70,
          tempC: 75,
          seconds: [15, 20],
          milkMl: 180,
        }}
      />
    )
    const items = screen.getAllByRole("listitem").map((li) => li.textContent)
    expect(items).toEqual([
      "2 g · 1 heaped bamboo scoop",
      "70 ml water",
      "75°C / 167°F",
      "15–20 s",
      "180 ml milk",
    ])
    const svgs = container.querySelectorAll("svg")
    expect(svgs).toHaveLength(5)
    svgs.forEach((s) => expect(s).toHaveAttribute("aria-hidden", "true"))
  })

  it("omits absent amounts and formats ranges", () => {
    render(<PrepSpecs step={{ title: "x", body: "b", waterMl: [30, 40] }} />)
    expect(screen.getAllByRole("listitem")).toHaveLength(1)
    expect(screen.getByText("30–40 ml water")).toBeInTheDocument()
  })

  it("renders nothing without amounts", () => {
    const { container } = render(<PrepSpecs step={{ title: "x", body: "b" }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
