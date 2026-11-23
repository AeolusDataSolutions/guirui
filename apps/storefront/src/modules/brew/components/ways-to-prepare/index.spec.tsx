import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { selectMethods } from "@lib/preparation"
import WaysToPrepare from "./index"

const selections = selectMethods({ kind: "matcha", use: ["usucha"] })

describe("WaysToPrepare", () => {
  it("renders nothing for an empty selection", () => {
    const { container } = render(<WaysToPrepare selections={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("has a labelled section with the heading", () => {
    render(<WaysToPrepare selections={selections} />)
    const heading = screen.getByRole("heading", { level: 2, name: "Ways to prepare" })
    expect(screen.getByRole("region", { name: "Ways to prepare" })).toContainElement(heading)
  })

  it("opens the first method by default and keeps the others closed", () => {
    render(<WaysToPrepare selections={selections} />)
    expect(screen.getByText(selections[0].method.steps[0].body)).toBeVisible()
    expect(screen.queryByText(selections[1].method.steps[0].body)).toBeNull()
  })

  it("opens another item when its trigger is clicked", async () => {
    const user = userEvent.setup()
    render(<WaysToPrepare selections={selections} />)
    const second = selections[1].method
    await user.click(screen.getAllByRole("button")[1])
    expect(await screen.findByText(second.steps[0].body)).toBeVisible()
    expect(screen.queryByText(selections[0].method.steps[0].body)).toBeNull()
  })

  it("shows the recommended subtitle only on recommended items", () => {
    render(<WaysToPrepare selections={selections} />)
    const recommended = selections.filter((s) => s.recommended).length
    expect(screen.getAllByText("Recommended for this grade")).toHaveLength(recommended)
    expect(recommended).toBeLessThan(selections.length)
  })

  it("titles items with name and gloss", () => {
    render(<WaysToPrepare selections={selections} />)
    expect(screen.getByText("Usucha · thin tea")).toBeInTheDocument()
  })

  it("links to the full guide and shows the tools row", () => {
    render(<WaysToPrepare selections={selections} />)
    const link = screen.getByRole("link", { name: /full guide/i })
    expect(link.getAttribute("href")).toMatch(/\/brew\/usucha$/)
    expect(screen.getByText("What you need")).toBeInTheDocument()
  })
})
