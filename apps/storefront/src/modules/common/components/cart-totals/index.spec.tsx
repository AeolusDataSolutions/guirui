import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import CartTotals from "./index"

type TotalsOverrides = Partial<{
  currency_code: string
  item_subtotal: number
  shipping_subtotal: number
  discount_subtotal: number
  tax_total: number | undefined
  total: number
}>

const makeTotals = (overrides: TotalsOverrides = {}) => ({
  currency_code: "usd",
  item_subtotal: 30,
  shipping_subtotal: 20,
  discount_subtotal: 3,
  tax_total: 0,
  total: 47,
  ...overrides,
})

describe("CartTotals taxes row", () => {
  it("hides the taxes row when tax_total is 0", () => {
    render(<CartTotals totals={makeTotals()} />)

    expect(screen.queryByTestId("cart-taxes")).not.toBeInTheDocument()
    expect(screen.getByTestId("cart-discount")).toHaveTextContent("- $3.00")
    expect(screen.getByTestId("cart-total")).toHaveTextContent("$47.00")
  })

  it("hides the taxes row when tax_total is undefined", () => {
    render(<CartTotals totals={makeTotals({ tax_total: undefined })} />)

    expect(screen.queryByTestId("cart-taxes")).not.toBeInTheDocument()
  })

  it("shows the taxes row when tax_total is greater than 0", () => {
    render(<CartTotals totals={makeTotals({ tax_total: 2.5, total: 49.5 })} />)

    expect(screen.getByTestId("cart-taxes")).toHaveAttribute(
      "data-value",
      "2.5"
    )
    expect(screen.getByTestId("cart-taxes")).toHaveTextContent("$2.50")
  })
})
