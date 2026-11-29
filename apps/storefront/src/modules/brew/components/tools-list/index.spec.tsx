import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PREP_TOOLS } from "@lib/preparation/tools"
import ToolsList from "./index"

describe("ToolsList", () => {
  it("renders every tool as a numbered item with its id as anchor", () => {
    const { container } = render(<ToolsList tools={PREP_TOOLS} />)
    const items = screen.getAllByRole("listitem")
    expect(items).toHaveLength(PREP_TOOLS.length)
    PREP_TOOLS.forEach((tool, i) => {
      expect(items[i]).toHaveAttribute("id", tool.id)
      expect(within(items[i]).getByText(String(i + 1).padStart(2, "0"))).toBeInTheDocument()
      expect(within(items[i]).getByText(tool.name)).toBeInTheDocument()
      expect(within(items[i]).getByText(tool.gloss)).toBeInTheDocument()
      expect(within(items[i]).getByText(tool.purpose)).toBeInTheDocument()
    })
    expect(container.querySelector("ol")).not.toBeNull()
  })
})
