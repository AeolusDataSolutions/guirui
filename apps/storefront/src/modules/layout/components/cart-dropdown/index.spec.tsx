import { deleteLineItem, updateLineItem } from "@lib/data/cart"
import type { HttpTypes } from "@medusajs/types"
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import CartDropdown from "./index"

vi.mock("@lib/data/cart", () => ({
  deleteLineItem: vi.fn(),
  updateLineItem: vi.fn(),
}))

// The quantity stepper's <output> also has the status role; the mounted
// announcement region is the sr-only CartStatus node.
const cartStatus = () =>
  screen
    .getAllByRole("status")
    .find((el) => el.classList.contains("sr-only"))

it("names the dropdown controls, reports a failed removal, and announces a successful retry", async () => {
  const user = userEvent.setup()
  vi.mocked(deleteLineItem)
    .mockRejectedValueOnce(new Error("Cart unavailable"))
    .mockResolvedValueOnce(null)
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
  const status = cartStatus()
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
  expect(cartStatus()).toBe(status)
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

it("shows a quantity stepper on the thumbnail row instead of a badge or quantity text span", async () => {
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

  expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
  expect(screen.queryByTestId("cart-item-quantity")).not.toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: "Increase quantity for Matcha, Tin" })
  ).toBeInTheDocument()
  expect(screen.getByLabelText("Quantity for Matcha, Tin")).toHaveTextContent("3")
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

  const increase = row.getByRole("button", {
    name: "Increase quantity for Ceremonial Matcha, 30g Refillable Tin",
  })
  expect(row.queryByTestId("subscription-fixed-quantity")).not.toBeInTheDocument()
  expect(row.queryByRole("combobox")).not.toBeInTheDocument()

  await user.click(increase)

  expect(
    row.getByTestId("product-price").closest(".whitespace-nowrap")
  ).not.toBeNull()
  expect(updateLineItem).toHaveBeenCalledWith({ lineId: "line_1", quantity: 2 })
  expect(cartStatus()).toHaveTextContent(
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
  expect(
    row.queryByRole("button", { name: /quantity for/i })
  ).not.toBeInTheDocument()
})

it("shows only the plain tin cutout, never the packshot background, for a starter-tin item in the drawer", async () => {
  const user = userEvent.setup()
  const item = {
    id: "line_1",
    title: "30g Refillable Tin",
    product_title: "Ceremonial Matcha",
    product_handle: "ceremonial-matcha",
    thumbnail: null,
    quantity: 1,
    metadata: {
      is_subscription: true,
      frequency_interval: "week",
      frequency_value: 4,
    },
    variant: {
      id: "var_tin",
      title: "30g Refillable Tin",
      metadata: { format: "tin" },
      product: {
        images: [{ url: "/images/products/guirui-tin-and-refill-cutout.webp" }],
        metadata: {
          packshot_background: "/images/products/packshot-bg.webp",
        },
      },
    },
  } as unknown as HttpTypes.StoreCartLineItem
  const cart = { id: "cart_1", items: [item], currency_code: "usd" } as HttpTypes.StoreCart

  const { container } = render(<CartDropdown cart={cart} />)
  await user.hover(screen.getByTestId("nav-cart-link"))

  const srcs = Array.from(container.querySelectorAll("img")).map((img) =>
    img.getAttribute("src")
  )
  expect(srcs).toContain(
    "/images/products/guirui-tin-cutout.webp?finish=matte-white-studio-v2"
  )
  expect(srcs).not.toContain("/images/products/packshot-bg.webp")
  expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
})

it("overrides the composite thumbnail with the refill-only cutout for a refill item in the drawer", async () => {
  const user = userEvent.setup()
  const item = {
    id: "line_1",
    title: "30g Refill",
    product_title: "Ceremonial Matcha",
    product_handle: "ceremonial-matcha",
    thumbnail: "/images/products/guirui-tin-and-refill-cutout.webp",
    quantity: 1,
    variant: {
      id: "var_refill",
      title: "30g Refill",
      metadata: { format: "refill" },
      product: {
        images: [{ url: "/images/products/guirui-tin-and-refill-cutout.webp" }],
        metadata: {
          packshot_background: "/images/products/packshot-bg.webp",
        },
      },
    },
  } as unknown as HttpTypes.StoreCartLineItem
  const cart = { id: "cart_1", items: [item], currency_code: "usd" } as HttpTypes.StoreCart

  const { container } = render(<CartDropdown cart={cart} />)
  await user.hover(screen.getByTestId("nav-cart-link"))

  const srcs = Array.from(container.querySelectorAll("img")).map((img) =>
    img.getAttribute("src")
  )
  expect(srcs).toContain(
    "/images/products/guirui-refill-cutout.webp?finish=matte-white-studio-v2"
  )
  expect(srcs.some((src) => src?.includes("guirui-tin-and-refill-cutout"))).toBe(false)
  expect(srcs).not.toContain("/images/products/packshot-bg.webp")
})

const stepperItem = {
  id: "line_1",
  title: "Refillable Tin + 30g Refill",
  product_title: "Ceremonial Matcha",
  product_handle: "ceremonial-matcha",
  quantity: 2,
  variant: { title: "30g Refill" },
} as HttpTypes.StoreCartLineItem
const stepperCart = (quantity: number) =>
  ({
    id: "cart_1",
    items: [{ ...stepperItem, quantity }],
    currency_code: "usd",
  }) as HttpTypes.StoreCart

it("keeps the quantity stepper out of any link and updates the line in place", async () => {
  const user = userEvent.setup()
  vi.mocked(updateLineItem).mockResolvedValue(stepperCart(3))
  render(<CartDropdown cart={stepperCart(2)} />)
  await user.hover(screen.getByTestId("nav-cart-link"))
  const row = within(screen.getByTestId("cart-item"))
  const increase = row.getByRole("button", { name: /Increase quantity/ })
  const decrease = row.getByRole("button", { name: /Decrease quantity/ })

  expect(increase.closest("a")).toBeNull()
  expect(decrease.closest("a")).toBeNull()

  await user.click(increase)

  expect(updateLineItem).toHaveBeenCalledWith({ lineId: "line_1", quantity: 3 })
  expect(await row.findByLabelText(/Quantity for/)).toHaveTextContent("3")
  expect(screen.getByTestId("nav-cart-dropdown")).toBeVisible()

  await user.click(decrease)
  expect(updateLineItem).toHaveBeenLastCalledWith({ lineId: "line_1", quantity: 2 })
})

it("stays open when the stepper button loses focus under the pointer", async () => {
  const user = userEvent.setup()
  render(<CartDropdown cart={stepperCart(2)} />)
  await user.hover(screen.getByTestId("nav-cart-link"))
  const increase = screen.getByRole("button", { name: /Increase quantity/ })
  await user.hover(increase)

  // Disabling the focused button while a quantity request is pending drops
  // focus to the body: a blur with no related target.
  fireEvent.blur(increase, { relatedTarget: null })
  await new Promise((resolve) => setTimeout(resolve, 400))

  expect(screen.getByTestId("nav-cart-dropdown")).toBeInTheDocument()
})

it("does not arm the auto-close after a quantity change made inside the drawer", async () => {
  // The header cart store outlives each test; use a quantity no earlier test
  // published so the change is real.
  const user = userEvent.setup()
  vi.mocked(updateLineItem).mockResolvedValue(stepperCart(7))
  render(<CartDropdown cart={stepperCart(2)} />)
  await user.hover(screen.getByTestId("nav-cart-link"))
  const row = within(screen.getByTestId("cart-item"))
  // The drawer's 5 s "just added" auto-close uses window.setTimeout.
  const setTimeoutSpy = vi.spyOn(window, "setTimeout")
  try {
    await user.click(row.getByRole("button", { name: /Increase quantity/ }))
    expect(await row.findByLabelText(/Quantity for/)).toHaveTextContent("7")

    const autoClose = setTimeoutSpy.mock.calls.filter(([, ms]) => ms === 5000)
    expect(autoClose).toHaveLength(0)
  } finally {
    setTimeoutSpy.mockRestore()
  }
})
