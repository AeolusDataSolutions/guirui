import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import Item from "./index"

vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => <div data-testid="thumbnail" />,
}))

const makeItem = (overrides: Record<string, unknown> = {}) =>
  ({
    id: "line_1",
    product_title: "Roasted Hojicha",
    variant: { title: "Refillable Tin + 30g Refill" },
    thumbnail: null,
    quantity: 1,
    total: 27,
    original_total: 30,
    ...overrides,
  }) as unknown as HttpTypes.StoreOrderLineItem

const renderItem = (item: HttpTypes.StoreOrderLineItem) =>
  render(
    <table>
      <tbody>
        <Item item={item} currencyCode="usd" />
      </tbody>
    </table>
  )

describe("order Item price rows", () => {
  it("shows only the line total at quantity 1 when discounted", () => {
    renderItem(makeItem())

    expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$30.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
  })

  it("shows only the line total at quantity 1 when not discounted", () => {
    renderItem(makeItem({ total: 30, original_total: 30 }))

    expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(screen.getByTestId("product-price")).toHaveTextContent("$30.00")
  })

  it("shows a quantity badge and no unit prices when quantity is greater than 1", () => {
    renderItem(makeItem({ quantity: 3, total: 81, original_total: 90 }))

    expect(screen.getByTestId("product-quantity")).toHaveTextContent("3")
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$90.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$81.00")
  })
})
