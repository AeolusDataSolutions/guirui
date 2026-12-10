import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import Item from "./index"

vi.mock("@lib/data/cart", () => ({
  deleteLineItem: vi.fn(),
  updateLineItem: vi.fn(),
}))

const makeItem = (overrides: Record<string, unknown> = {}) =>
  ({
    id: "line_1",
    title: "Ceremonial Matcha",
    product_title: "Ceremonial Matcha",
    product_handle: "ceremonial-matcha",
    thumbnail: "/images/products/matcha.webp",
    quantity: 1,
    total: 27,
    original_total: 30,
    variant: {
      id: "var_1",
      manage_inventory: false,
      product: { images: [] },
    },
    ...overrides,
  }) as unknown as HttpTypes.StoreCartLineItem

const renderItem = (
  item: HttpTypes.StoreCartLineItem,
  type: "full" | "preview"
) =>
  type === "preview"
    ? render(
        <table>
          <tbody>
            <Item item={item} type={type} currencyCode="usd" />
          </tbody>
        </table>
      )
    : render(<Item item={item} type={type} currencyCode="usd" />)

describe("cart Item quantity badge and prices", () => {
  it("shows no badge and no unit price at quantity 1 in full view", () => {
    renderItem(makeItem(), "full")

    expect(screen.getByTestId("product-row").tagName).toBe("DIV")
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

  it("shows a quantity badge and no unit price above quantity 1 in full view", () => {
    renderItem(makeItem({ quantity: 3, total: 81, original_total: 90 }), "full")

    expect(screen.getByTestId("product-row").tagName).toBe("DIV")
    expect(screen.getByTestId("product-select-button")).toBeInTheDocument()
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

  it("shows a quantity badge and no unit price above quantity 1 in preview", () => {
    renderItem(
      makeItem({ quantity: 3, total: 81, original_total: 90 }),
      "preview"
    )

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
