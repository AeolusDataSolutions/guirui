import { deleteLineItem } from "@lib/data/cart"
import type { HttpTypes } from "@medusajs/types"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import CartDropdown from "./index"

vi.mock("@lib/data/cart", () => ({ deleteLineItem: vi.fn() }))

it("names the dropdown controls, reports a failed removal, and announces a successful retry", async () => {
  const user = userEvent.setup()
  vi.mocked(deleteLineItem)
    .mockRejectedValueOnce(new Error("Cart unavailable"))
    .mockResolvedValueOnce(undefined)
  const title = "Ceremonial Matcha"
  const item = {
    id: "line_1",
    title: "30g Refillable Tin",
    product_title: title,
    product_handle: "ceremonial-matcha",
    thumbnail: "/images/products/matcha.webp",
    quantity: 1,
    variant: { title: "30g Refillable Tin" },
  } as HttpTypes.StoreCartLineItem
  const cart = { id: "cart_1", items: [item], currency_code: "usd" } as HttpTypes.StoreCart
  const { rerender } = render(<CartDropdown cart={cart} />)
  const status = screen.getByRole("status")
  expect(status).toBeEmptyDOMElement()
  await user.hover(screen.getByTestId("nav-cart-link"))
  const row = within(screen.getByTestId("cart-item"))

  expect(row.getByRole("link", { name: title })).toHaveAttribute("href", "/us/products/ceremonial-matcha")
  expect(row.queryByRole("link", { name: "Thumbnail" })).not.toBeInTheDocument()
  const remove = row.getByTestId("cart-item-remove-button")
  expect(remove).toHaveAccessibleName("Remove Ceremonial Matcha, 30g Refillable Tin")
  expect(remove).toHaveAttribute("type", "button")

  await user.click(remove)
  expect(row.getByRole("alert")).toBeVisible()
  expect(row.getByRole("alert")).toHaveTextContent(/couldn’t remove/i)
  expect(status).toBeEmptyDOMElement()

  await user.click(remove)
  rerender(<CartDropdown cart={{ ...cart, items: [] }} />)

  expect(screen.queryByTestId("cart-item")).not.toBeInTheDocument()
  expect(screen.getByRole("status")).toBe(status)
  expect(status).toHaveTextContent("Removed Ceremonial Matcha, 30g Refillable Tin from your cart.")
})
