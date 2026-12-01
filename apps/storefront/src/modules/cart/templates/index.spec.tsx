import { deleteLineItem, updateLineItem } from "@lib/data/cart"
import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import CartTemplate from "./index"

vi.mock("@lib/data/cart", () => ({
  deleteLineItem: vi.fn(),
  updateLineItem: vi.fn(),
}))

const productName = "Ceremonial Matcha"
const itemName = "Ceremonial Matcha, 30g Refillable Tin"
const item = {
  id: "line_1",
  title: productName,
  product_title: productName,
  product_handle: "ceremonial-matcha",
  variant_title: "30g Refillable Tin",
  thumbnail: "/images/products/matcha.webp",
  quantity: 1,
  total: 1234,
} as HttpTypes.StoreCartLineItem
const cart = { id: "cart_1", items: [item], currency_code: "usd" } as HttpTypes.StoreCart

describe("cart item accessibility", () => {
  beforeEach(() => {
    vi.mocked(deleteLineItem).mockReset().mockResolvedValue(undefined)
    vi.mocked(updateLineItem).mockReset().mockResolvedValue(undefined)
  })

  it("names the quantity, remove button, and thumbnail link from the item", () => {
    render(<CartTemplate cart={cart} customer={null} />)

    expect(screen.getByTestId("product-select-button")).toHaveAccessibleName(`Quantity for ${itemName}`)
    const removeButton = screen.getByTestId("product-delete-button")
    expect(removeButton).toHaveAccessibleName(`Remove ${itemName}`)
    expect(removeButton).toHaveAttribute("type", "button")
    expect(screen.getByRole("link", { name: productName })).toHaveAttribute(
      "href",
      "/us/products/ceremonial-matcha"
    )
    expect(screen.queryByRole("link", { name: "Thumbnail" })).not.toBeInTheDocument()
  })

  it("announces successful quantity changes in a mounted status", async () => {
    const user = userEvent.setup()
    render(<CartTemplate cart={cart} customer={null} />)
    const status = screen.getByRole("status")
    expect(status).toBeEmptyDOMElement()

    await user.selectOptions(screen.getByRole("combobox"), "2")

    expect(updateLineItem).toHaveBeenCalledWith({ lineId: item.id, quantity: 2 })
    expect(status).toHaveTextContent(`Quantity for ${itemName} updated to 2.`)
  })

  it("keeps the removal announcement mounted when the last row disappears", async () => {
    const user = userEvent.setup()
    const { rerender } = render(<CartTemplate cart={cart} customer={null} />)
    const status = screen.getByRole("status")
    expect(status).toBeEmptyDOMElement()

    await user.click(screen.getByTestId("product-delete-button"))
    expect(deleteLineItem).toHaveBeenCalledWith(item.id)
    rerender(<CartTemplate cart={{ ...cart, items: [] }} customer={null} />)

    expect(screen.queryByTestId("product-row")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toBe(status)
    expect(status).toHaveTextContent(`Removed ${itemName} from your cart.`)
  })

  it("shows and announces a failed quantity change", async () => {
    vi.mocked(updateLineItem).mockRejectedValueOnce(new Error("Only one left"))
    const user = userEvent.setup()
    render(<CartTemplate cart={cart} customer={null} />)

    await user.selectOptions(screen.getByRole("combobox"), "2")

    expect(screen.getByTestId("product-error-message")).toBe(screen.getByRole("alert"))
    expect(screen.getByRole("alert")).toBeVisible()
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t change the quantity. Please try again.")
    expect(screen.getByRole("combobox")).toHaveValue("1")
    expect(screen.getByRole("status")).toBeEmptyDOMElement()
  })

  it("shows and announces a failed removal and allows retrying", async () => {
    vi.mocked(deleteLineItem).mockRejectedValueOnce(new Error("Cart unavailable"))
    const user = userEvent.setup()
    render(<CartTemplate cart={cart} customer={null} />)

    const button = screen.getByTestId("product-delete-button")
    await user.click(button)

    expect(screen.getByRole("alert")).toBeVisible()
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn’t remove/i)
    expect(button).toBeEnabled()
    expect(screen.getByRole("status")).toBeEmptyDOMElement()

    await user.click(button)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(`Removed ${itemName} from your cart.`)
  })
})
