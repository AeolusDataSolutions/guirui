import { deleteLineItem, updateLineItem } from "@lib/data/cart"
import type { HttpTypes } from "@medusajs/types"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import CartDropdown from "./index"

vi.mock("@lib/data/cart", () => ({
  deleteLineItem: vi.fn(),
  updateLineItem: vi.fn(),
}))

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

it("shows the net compact subtotal and the free-shipping nudge", async () => {
  const user = userEvent.setup()
  const item = {
    id: "line_1",
    title: "Tin",
    product_title: "Matcha",
    product_handle: "matcha",
    quantity: 1,
    variant: { title: "Tin" },
  } as HttpTypes.StoreCartLineItem
  const cart = {
    id: "cart_1",
    items: [item],
    currency_code: "usd",
    item_subtotal: 44,
    subtotal: 59,
    item_total: 38,
    item_tax_total: 0,
    discount_subtotal: 6,
    total: 38,
  } as unknown as HttpTypes.StoreCart
  const shippingOptions = [
    {
      id: "so_1",
      calculated_price: {},
      prices: [{ amount: 8, currency_code: "usd", price_rules: [] }],
      rules: [{ attribute: "free_shipping", operator: "nin", value: ["true"] }],
    },
  ] as unknown as HttpTypes.StoreCartShippingOption[]

  render(<CartDropdown cart={cart} shippingOptions={shippingOptions} />)
  await user.hover(screen.getByTestId("nav-cart-link"))

  const subtotal = screen.getByTestId("cart-subtotal")
  expect(subtotal).toHaveTextContent("$38.00")
  expect(subtotal).toHaveAttribute("data-value", "38")
  expect(screen.queryByTestId("cart-discount")).not.toBeInTheDocument()
  expect(
    screen.getByText("Shipping & taxes calculated at checkout")
  ).toBeInTheDocument()
  const dropdown = screen.getByTestId("nav-cart-dropdown")
  expect(dropdown).toHaveTextContent("away from free standard shipping")
  expect(dropdown).toHaveTextContent("$22.00")
})

it("shows a quantity badge on the thumbnail instead of a quantity text span", async () => {
  const user = userEvent.setup()
  const item = {
    id: "line_1",
    title: "Tin",
    product_title: "Matcha",
    product_handle: "matcha",
    thumbnail: "/images/products/matcha.webp",
    quantity: 3,
    total: 81,
    original_total: 90,
    variant: { title: "Tin" },
  } as HttpTypes.StoreCartLineItem
  const cart = {
    id: "cart_1",
    items: [item],
    currency_code: "usd",
    item_subtotal: 90,
    discount_subtotal: 9,
    total: 81,
  } as unknown as HttpTypes.StoreCart

  render(<CartDropdown cart={cart} />)
  await user.hover(screen.getByTestId("nav-cart-link"))

  expect(screen.getByTestId("product-quantity")).toHaveTextContent("3")
  expect(screen.queryByTestId("cart-item-quantity")).not.toBeInTheDocument()
})

it("edits the quantity of a one-time item in the drawer", async () => {
  const user = userEvent.setup()
  vi.mocked(updateLineItem).mockResolvedValue(undefined as never)
  const item = {
    id: "line_1",
    title: "30g Refillable Tin",
    product_title: "Ceremonial Matcha",
    product_handle: "ceremonial-matcha",
    thumbnail: "/images/products/matcha.webp",
    quantity: 1,
    variant: { title: "30g Refillable Tin" },
  } as HttpTypes.StoreCartLineItem
  const cart = { id: "cart_1", items: [item], currency_code: "usd" } as HttpTypes.StoreCart

  render(<CartDropdown cart={cart} />)
  await user.hover(screen.getByTestId("nav-cart-link"))
  const row = within(screen.getByTestId("cart-item"))

  const select = row.getByTestId("product-select-button")
  expect(select).toHaveAccessibleName(
    "Quantity for Ceremonial Matcha, 30g Refillable Tin"
  )
  expect(row.queryByTestId("subscription-fixed-quantity")).not.toBeInTheDocument()

  await user.selectOptions(select, "2")

  expect(updateLineItem).toHaveBeenCalledWith({ lineId: "line_1", quantity: 2 })
  expect(screen.getByRole("status")).toHaveTextContent(
    "Quantity for Ceremonial Matcha, 30g Refillable Tin updated to 2."
  )
})

it("shows a fixed quantity of one for a subscription item in the drawer", async () => {
  const user = userEvent.setup()
  const item = {
    id: "line_1",
    title: "30g Refillable Tin",
    product_title: "Ceremonial Matcha",
    product_handle: "ceremonial-matcha",
    thumbnail: "/images/products/matcha.webp",
    quantity: 1,
    metadata: {
      is_subscription: true,
      frequency_interval: "week",
      frequency_value: 4,
    },
    variant: { title: "30g Refillable Tin" },
  } as unknown as HttpTypes.StoreCartLineItem
  const cart = { id: "cart_1", items: [item], currency_code: "usd" } as HttpTypes.StoreCart

  render(<CartDropdown cart={cart} />)
  await user.hover(screen.getByTestId("nav-cart-link"))
  const row = within(screen.getByTestId("cart-item"))

  expect(row.getByTestId("subscription-fixed-quantity")).toHaveTextContent("1")
  expect(row.queryByTestId("product-select-button")).not.toBeInTheDocument()
})
