import type { StoreCart, StoreCartShippingOption } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import ShippingPriceNudge from "./index"

const DISMISSED_KEY = "guirui:free-shipping-popup-dismissed"

const { usePathnameMock } = vi.hoisted(() => ({
  usePathnameMock: vi.fn(() => "/us"),
}))

vi.mock("next/navigation", () => ({
  usePathname: usePathnameMock,
}))

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string
    children: React.ReactNode
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const cart = { item_total: 38, currency_code: "usd" } as unknown as StoreCart

const shippingOptions = [
  {
    id: "so_1",
    calculated_price: {},
    prices: [
      {
        amount: 0,
        currency_code: "usd",
        price_rules: [
          { attribute: "item_total", operator: "gte", value: "60" },
        ],
      },
    ],
  },
] as unknown as StoreCartShippingOption[]

const renderStrip = () =>
  render(
    <ShippingPriceNudge
      variant="popup"
      cart={cart}
      shippingOptions={shippingOptions}
    />
  )

const wrapper = () =>
  screen.getByRole("progressbar", { hidden: true }).parentElement as HTMLElement

describe("FreeShippingPopup strip", () => {
  beforeEach(() => {
    sessionStorage.clear()
    document.body.className = ""
    usePathnameMock.mockReturnValue("/us")
  })

  it("shows the remaining amount and progress", () => {
    renderStrip()

    expect(screen.getByText("$22.00")).toBeInTheDocument()
    // Phones read "to free shipping"; wider screens "away from free shipping".
    expect(screen.getByText("to")).toHaveClass("xsmall:hidden")
    expect(screen.getByText("away from")).toHaveClass("hidden", "xsmall:inline")
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "63"
    )
  })

  it("closes, remembers the dismissal and hides the strip", async () => {
    const user = userEvent.setup()
    renderStrip()

    await user.click(
      screen.getByRole("button", { name: "Close free shipping notice" })
    )

    expect(sessionStorage.getItem(DISMISSED_KEY)).toBe("1")
    expect(wrapper()).toHaveClass("invisible")
  })

  it("renders nothing on the cart page", () => {
    usePathnameMock.mockReturnValue("/us/cart")
    const { container } = renderStrip()

    expect(container).toBeEmptyDOMElement()
  })

  it("pads the body only while open", async () => {
    const user = userEvent.setup()
    renderStrip()

    expect(document.body).toHaveClass("has-shipping-strip")

    await user.click(
      screen.getByRole("button", { name: "Close free shipping notice" })
    )

    expect(document.body).not.toHaveClass("has-shipping-strip")
  })

  it("is hidden on phones on product pages", () => {
    usePathnameMock.mockReturnValue("/us/products/x")
    renderStrip()

    expect(wrapper()).toHaveClass("hidden", "small:block")
  })
})

describe("FreeShippingInline", () => {
  const renderInline = (
    overrides: Partial<{
      cart: StoreCart
      options: StoreCartShippingOption[]
      className: string
    }> = {}
  ) =>
    render(
      <ShippingPriceNudge
        variant="inline"
        cart={overrides.cart ?? cart}
        shippingOptions={overrides.options ?? shippingOptions}
        className={overrides.className}
      />
    )

  it("shows the remaining amount and progress", () => {
    renderInline({ className: "mb-5" })

    expect(screen.getByText("$22.00")).toBeInTheDocument()
    expect(
      screen.getByText(/away from\s+free standard shipping/)
    ).toBeInTheDocument()
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "63"
    )
    expect(screen.getByTestId("free-shipping-inline")).toHaveClass("mb-5")
  })

  it("shows the qualified message at full progress", () => {
    renderInline({
      cart: { item_total: 75, currency_code: "usd" } as unknown as StoreCart,
    })

    expect(
      screen.getByText("Your order qualifies for free standard shipping")
    ).toBeInTheDocument()
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100"
    )
  })

  it("renders nothing without an item_total rule price", () => {
    const { container } = renderInline({
      options: [
        {
          id: "so_2",
          calculated_price: {},
          prices: [{ amount: 5, currency_code: "usd", price_rules: [] }],
        },
      ] as unknown as StoreCartShippingOption[],
    })

    expect(container).toBeEmptyDOMElement()
  })
})
