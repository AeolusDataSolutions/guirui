import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { PREP_METHOD_ORDER, PREP_METHODS } from "@lib/preparation"
import MethodFilter from "./index"

const methods = PREP_METHOD_ORDER.map((id) => PREP_METHODS[id])

describe("MethodFilter", () => {
  it("renders chips with All pressed and every card", () => {
    render(<MethodFilter methods={methods} />)
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    expect(screen.getByRole("button", { name: "Iced" })).toHaveAttribute(
      "aria-pressed",
      "false"
    )
    expect(screen.getAllByRole("link")).toHaveLength(methods.length)
  })

  it("filters by temperature and resets with All", async () => {
    const user = userEvent.setup()
    render(<MethodFilter methods={methods} />)
    await user.click(screen.getByRole("button", { name: "Hot" }))
    const list = screen.getByRole("list")
    expect(within(list).getAllByRole("link")).toHaveLength(2)
    expect(screen.getByRole("button", { name: "Hot" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    await user.click(screen.getByRole("button", { name: "All" }))
    expect(screen.getAllByRole("link")).toHaveLength(methods.length)
  })

  it("hides chips with no matching methods", () => {
    render(<MethodFilter methods={[PREP_METHODS.usucha]} />)
    expect(screen.queryByRole("button", { name: "Iced" })).toBeNull()
    expect(screen.getByRole("button", { name: "Hot" })).toBeInTheDocument()
  })
})
