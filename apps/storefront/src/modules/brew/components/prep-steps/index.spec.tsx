import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PREP_METHODS } from "@lib/preparation"
import PrepSteps from "./index"

const steps = PREP_METHODS.usucha.steps

describe("PrepSteps", () => {
  it("renders an ordered list with zero-padded numbers and titles", () => {
    const { container } = render(<PrepSteps steps={steps} />)
    const ol = container.querySelector("ol")!
    expect(ol.children).toHaveLength(steps.length)
    expect(screen.getByText("01")).toBeInTheDocument()
    expect(screen.getByText("02")).toBeInTheDocument()
    expect(screen.getByText(steps[0].title)).toBeInTheDocument()
    expect(screen.getByText(steps[0].body)).toBeInTheDocument()
  })

  it("shows specs for each step", () => {
    render(<PrepSteps steps={steps} />)
    expect(screen.getByText(/^2 g/)).toBeInTheDocument()
    expect(screen.getByText("70 ml water")).toBeInTheDocument()
    expect(screen.getByText(/75°C/)).toBeInTheDocument()
  })

  it("compact variant renders a 64px thumbnail per illustrated step", () => {
    render(<PrepSteps steps={steps} />)
    const imgs = screen.getAllByRole("img")
    expect(imgs).toHaveLength(steps.filter((s) => s.illustration).length)
    expect(imgs[0]).toHaveAttribute("alt", steps[0].illustration!.alt)
    expect(imgs[0].className).toContain("object-cover")
  })

  it("illustrated variant renders large images with sizes and a 3-column grid", () => {
    const { container } = render(<PrepSteps steps={steps} variant="illustrated" />)
    const imgs = screen.getAllByRole("img")
    expect(imgs).toHaveLength(steps.length)
    steps.forEach((step, i) => {
      expect(imgs[i]).toHaveAttribute("alt", step.illustration!.alt)
      expect(imgs[i]).toHaveAttribute("sizes", "(min-width: 1024px) 33vw, 100vw")
    })
    expect(container.querySelector("picture source")).toHaveAttribute(
      "srcset", "/images/brew/mobile/step-1-sift.avif"
    )
    expect(container.querySelector("ol")!.className).toContain("small:grid-cols-3")
  })

  it("renders steps without an illustration without an image", () => {
    render(
      <PrepSteps
        variant="illustrated"
        steps={[{ title: "Plain", body: "No picture." }]}
      />
    )
    expect(screen.queryByRole("img")).toBeNull()
    expect(screen.getByText("Plain")).toBeInTheDocument()
  })

  it("adds opt-in ids and scroll margin with idPrefix", () => {
    const { container } = render(
      <PrepSteps steps={steps} variant="illustrated" idPrefix="step-" />
    )
    const items = container.querySelector("ol")!.children
    expect(items[0]).toHaveAttribute("id", "step-1")
    expect(items[1]).toHaveAttribute("id", "step-2")
    expect(items[0].className).toContain("scroll-mt-24")
  })

  it("adds ids to the compact variant too", () => {
    const { container } = render(<PrepSteps steps={steps} idPrefix="s-" />)
    expect(container.querySelector("li")).toHaveAttribute("id", "s-1")
  })

  it("renders no ids without idPrefix", () => {
    const { container } = render(<PrepSteps steps={steps} variant="illustrated" />)
    expect(container.querySelector("li[id]")).toBeNull()
  })
})
