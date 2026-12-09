import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import type { HttpTypes } from "@medusajs/types"
import { SelectedVariantProvider } from "@modules/products/context/selected-variant"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import ProductActions from "./index"

vi.mock("@lib/data/cart", () => ({ addToCart: vi.fn() }))
vi.mock("@lib/cart-store", () => ({ publishCart: vi.fn() }))
vi.mock("@lib/hooks/use-in-view", () => ({ useIntersection: vi.fn() }))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
  useSearchParams: () => new URLSearchParams(),
}))

function variant(id: string, title: string, format: string, netGrams: number, amount: number) {
  return {
    id,
    title,
    manage_inventory: true,
    inventory_quantity: 10,
    weight: 120,
    metadata: { format, net_grams: netGrams },
    options: [{ option_id: "format", value: title }],
    calculated_price: {
      calculated_amount: amount,
      original_amount: amount,
      calculated_price: { price_list_type: null },
      currency_code: "usd",
    },
  }
}

const tin = variant("tin", "30g Refillable Tin", "tin", 30, 32)
const sticks = variant("sticks", "12 Sticks", "sticks", 24, 26)
const product = {
  id: "prod_matcha",
  handle: "ceremonial-matcha",
  title: "Ceremonial Matcha",
  metadata: { kind: "matcha", grams_per_serving: 2 },
  options: [{ id: "format", title: "Format", values: [{ value: tin.title }, { value: sticks.title }] }],
  variants: [sticks, tin],
} as unknown as HttpTypes.StoreProduct
const region = { id: "reg_us" } as HttpTypes.StoreRegion

// Synthetic offer exercises cart quantity and cadence controls.
const offer: SubscriptionOffer = {
  product_id: product.id,
  variant_id: "tin",
  allowed_frequencies: [{
    label: "Monthly",
    frequency_value: 1,
    frequency_interval: "month",
    discount: { type: "percentage", value: 10 },
  }],
  minimum_cycles: null,
  trial_days: null,
}

function renderActions(subscriptionOffer?: SubscriptionOffer) {
  render(
    <SelectedVariantProvider initialVariantId="tin">
      <ProductActions product={product} region={region} offer={subscriptionOffer} />
    </SelectedVariantProvider>
  )
}

describe("retail product actions", () => {
  beforeEach(() => {
    vi.mocked(useIntersection).mockReturnValue(true)
    vi.mocked(addToCart).mockReset()
    vi.mocked(addToCart).mockResolvedValue({
      status: "added",
      cart: { id: "cart_1" } as HttpTypes.StoreCart,
    })
  })

  it("defaults to the tin, then sends the selected format and quantity to the cart", async () => {
    const user = userEvent.setup()
    renderActions()

    expect(screen.getByRole("button", { name: tin.title })).toHaveAttribute("aria-pressed", "true")
    expect(screen.queryByText(/a bowl/)).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: sticks.title }))
    expect(screen.getByRole("button", { name: sticks.title })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("product-price")).toHaveTextContent("$26.00")

    await user.click(screen.getByRole("button", { name: "Increase quantity" }))
    await user.click(screen.getByRole("button", { name: "Add to cart" }))
    expect(addToCart).toHaveBeenCalledWith({
      variantId: "sticks",
      quantity: 2,
      countryCode: "us",
      replaceCart: false,
      subscription: undefined,
    })
  })

  it("keeps the subscription cadence and adds a single unit", async () => {
    const user = userEvent.setup()
    renderActions(offer)

    const toggle = screen.getByRole("button", { name: "Subscribe & save" })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    await user.click(toggle)
    await user.click(screen.getByRole("radio", { name: /Subscribe & save/ }))
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Subscribe" }))
    expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({
      variantId: "tin",
      quantity: 1,
      subscription: { frequency_interval: "month", frequency_value: 1 },
    }))
  })

  it("does not carry a subscription to another variant", async () => {
    const user = userEvent.setup()
    renderActions(offer)
    await user.click(screen.getByRole("button", { name: "Subscribe & save" }))
    await user.click(screen.getByRole("radio", { name: /Subscribe & save/ }))
    await user.click(screen.getByRole("button", { name: sticks.title }))
    expect(screen.queryByRole("button", { name: "Subscribe & save" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Add to cart" }))
    expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({ variantId: "sticks", subscription: undefined }))
  })

  it("shows Subscribe & save after choosing the 12-stick variant with an offer", async () => {
    const user = userEvent.setup()
    renderActions({ ...offer, variant_id: sticks.id })

    expect(screen.queryByRole("button", { name: "Subscribe & save" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: sticks.title }))
    await user.click(screen.getByRole("button", { name: "Subscribe & save" }))
    await user.click(screen.getByRole("radio", { name: /Subscribe & save/ }))
    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({
      variantId: "sticks",
      quantity: 1,
      subscription: { frequency_interval: "month", frequency_value: 1 },
    }))
  })

  it.each([
    { inView: true, button: "add-product-button" },
    { inView: false, button: "mobile-cart-button" },
  ])("announces a successful add from $button once in a mounted status", async ({ inView, button }) => {
    vi.mocked(useIntersection).mockReturnValue(inView)
    const user = userEvent.setup()
    renderActions()
    const status = screen.getByRole("status", { name: "" })
    expect(status).toBeEmptyDOMElement()

    await user.click(screen.getByTestId(button))

    expect(status).toHaveTextContent("Ceremonial Matcha, 30g Refillable Tin added to cart.")
    expect(screen.getAllByRole("status", { name: "" })).toEqual([status])
  })

  it("shows a single alert in the sticky mobile bar when its add fails", async () => {
    vi.mocked(useIntersection).mockReturnValue(false)
    vi.mocked(addToCart).mockRejectedValueOnce(new Error("Cart unavailable"))
    const user = userEvent.setup()
    renderActions()

    await user.click(screen.getByTestId("mobile-cart-button"))

    const alert = within(screen.getByTestId("mobile-actions")).getByRole("alert")
    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent("Couldn’t add this item. Please try again.")
    expect(screen.getAllByRole("alert")).toEqual([alert])
  })

  it("matches variant offers from offers[] when switching between tin and eligible variant", async () => {
    const user = userEvent.setup()
    render(
      <SelectedVariantProvider initialVariantId="tin">
        <ProductActions
          product={product}
          region={region}
          offers={[{ ...offer, variant_id: sticks.id }]}
        />
      </SelectedVariantProvider>
    )

    expect(screen.queryByRole("button", { name: "Subscribe & save" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: sticks.title }))
    expect(screen.getByRole("button", { name: "Subscribe & save" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: tin.title }))
    expect(screen.queryByRole("button", { name: "Subscribe & save" })).not.toBeInTheDocument()
  })

  it("shows first shipment and recurring refill pricing for a Tin starter offer", async () => {
    const user = userEvent.setup()
    render(
      <SelectedVariantProvider initialVariantId="tin">
        <ProductActions
          product={product}
          region={region}
          offers={[
            {
              ...offer,
              variant_id: "tin",
              recurring_variant_id: "refill",
              recurring_unit_amount: 28,
              recurring_currency_code: "usd",
            },
          ]}
        />
      </SelectedVariantProvider>
    )

    const toggle = screen.getByRole("button", { name: "Subscribe & save" })
    await user.click(toggle)

    const subscribeRadio = screen.getByRole("radio", { name: /Subscribe & save/ })
    expect(subscribeRadio).toHaveTextContent("$28.80")
    expect(subscribeRadio).toHaveTextContent("$32.00")

    const breakdown = screen.getByTestId("purchase-starter-breakdown")
    expect(breakdown).toHaveTextContent(
      "First order with tin · Then $25.20 every month per 30g refill"
    )
    expect(screen.queryByText("Delivery frequency")).not.toBeInTheDocument()

    await user.click(subscribeRadio)
    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    expect(addToCart).toHaveBeenCalledWith(
      expect.objectContaining({
        variantId: "tin",
        quantity: 1,
        subscription: { frequency_interval: "month", frequency_value: 1 },
      })
    )
  })

  it("groups multi-cadence Tin starter options under one Subscribe card without duplicating rows", async () => {
    const user = userEvent.setup()
    render(
      <SelectedVariantProvider initialVariantId="tin">
        <ProductActions
          product={product}
          region={region}
          offers={[
            {
              ...offer,
              variant_id: "tin",
              recurring_variant_id: "refill",
              recurring_unit_amount: 28,
              recurring_currency_code: "usd",
              allowed_frequencies: [
                {
                  label: "Every 4 weeks",
                  frequency_value: 4,
                  frequency_interval: "week",
                  discount: { type: "percentage", value: 10 },
                },
                {
                  label: "Every 8 weeks",
                  frequency_value: 8,
                  frequency_interval: "week",
                  discount: { type: "percentage", value: 10 },
                },
              ],
            },
          ]}
        />
      </SelectedVariantProvider>
    )

    await user.click(screen.getByRole("button", { name: "Subscribe & save" }))

    expect(screen.queryByText("Delivery frequency")).not.toBeInTheDocument()
    expect(screen.getAllByText(/First order with tin/)).toHaveLength(1)
    expect(screen.getAllByText(/\$28\.80/)).toHaveLength(1)
    expect(screen.getAllByText(/\$25\.20/)).toHaveLength(1)
    expect(screen.getByRole("radio", { name: /Subscribe & save/ })).toHaveTextContent("$28.80")
    expect(screen.getByTestId("purchase-starter-breakdown")).toHaveTextContent(
      "First order with tin · Then $25.20 per 30g refill"
    )

    await user.click(screen.getByTestId("purchase-cadence-week:8"))
    expect(screen.getByRole("radio", { name: /Subscribe & save/ })).toHaveAttribute(
      "aria-checked",
      "true"
    )

    await user.click(screen.getByRole("button", { name: "Subscribe" }))
    expect(addToCart).toHaveBeenCalledWith(
      expect.objectContaining({
        variantId: "tin",
        quantity: 1,
        subscription: { frequency_interval: "week", frequency_value: 8 },
      })
    )
  })
})
