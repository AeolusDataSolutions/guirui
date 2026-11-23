import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { WHISK_CARE } from "@lib/preparation/tools"
import WhiskCare from "./index"

describe("WhiskCare", () => {
  it("renders the care steps as a numbered list", () => {
    render(<WhiskCare steps={WHISK_CARE} />)
    const items = screen.getAllByRole("listitem")
    expect(items).toHaveLength(WHISK_CARE.length)
    WHISK_CARE.forEach((step, i) => {
      expect(within(items[i]).getByText(String(i + 1).padStart(2, "0"))).toBeInTheDocument()
      expect(within(items[i]).getByText(step.title)).toBeInTheDocument()
      expect(within(items[i]).getByText(step.body)).toBeInTheDocument()
    })
  })
})
