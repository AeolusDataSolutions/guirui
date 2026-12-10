import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { formatOrderDate } from "@lib/util/order-date"
import LocalDate from "./index"

// 05:30 UTC on Dec 11 is still the evening of Dec 10 on the west coast.
const LATE_EVENING_PACIFIC = "2026-12-11T05:30:00.000Z"

describe("formatOrderDate", () => {
  it("formats in the zone it is given", () => {
    expect(formatOrderDate(LATE_EVENING_PACIFIC, "America/Vancouver")).toBe(
      "Dec 10, 2026"
    )
    expect(formatOrderDate(LATE_EVENING_PACIFIC, "America/Toronto")).toBe(
      "Dec 11, 2026"
    )
  })

  it("returns an empty string for missing or invalid dates", () => {
    expect(formatOrderDate(null)).toBe("")
    expect(formatOrderDate("not a date")).toBe("")
  })
})

describe("LocalDate", () => {
  it("shows the date in the runtime's own time zone after mount", () => {
    render(<LocalDate value={LATE_EVENING_PACIFIC} data-testid="d" />)
    const node = screen.getByTestId("d")
    expect(node).toHaveTextContent(formatOrderDate(LATE_EVENING_PACIFIC))
    expect(node).toHaveAttribute("datetime", LATE_EVENING_PACIFIC)
  })

  it("renders nothing for a missing date", () => {
    const { container } = render(<LocalDate value={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
