import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import LineItemPrice from "./index"

const makeItem = (total: number, originalTotal: number) =>
  ({ total, original_total: originalTotal }) as unknown as HttpTypes.StoreOrderLineItem

describe("LineItemPrice tight", () => {
  it("renders original and final prices inline when discounted", () => {
    render(
      <LineItemPrice item={makeItem(27, 30)} currencyCode="usd" style="tight" />
    )

    expect(screen.getByTestId("product-original-price")).toHaveTextContent("$30.00")
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
    expect(screen.getByTestId("product-price").parentElement).toHaveClass(
      "flex",
      "items-baseline",
      "justify-end"
    )
  })

  it("renders only the final price when not discounted", () => {
    render(
      <LineItemPrice item={makeItem(30, 30)} currencyCode="usd" style="tight" />
    )

    expect(screen.queryByTestId("product-original-price")).not.toBeInTheDocument()
    expect(screen.getByTestId("product-price")).toHaveTextContent("$30.00")
  })

  it("keeps labeled stacked layout in default style", () => {
    render(<LineItemPrice item={makeItem(27, 30)} currencyCode="usd" />)

    expect(screen.getByTestId("product-original-price")).toHaveTextContent("$30.00")
    expect(screen.getByText(/-10%/)).toBeInTheDocument()
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
  })
})
