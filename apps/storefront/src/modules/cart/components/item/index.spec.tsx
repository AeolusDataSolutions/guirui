import { updateLineItem } from "@lib/data/cart"
import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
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
) => render(<Item item={item} type={type} currencyCode="usd" />)

describe("cart Item quantity badge and prices", () => {
  it("shows the quantity stepper and no badge or unit price at quantity 1 in full view", () => {
    renderItem(makeItem(), "full")

    expect(screen.getByTestId("product-row").tagName).toBe("DIV")
    expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Decrease quantity for Ceremonial Matcha" })
    ).toBeDisabled()
    expect(
      screen.getByRole("button", { name: "Increase quantity for Ceremonial Matcha" })
    ).toBeEnabled()
    expect(screen.getByLabelText("Quantity for Ceremonial Matcha")).toHaveTextContent("1")
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$30.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
  })

  it("shows the quantity stepper and no badge above quantity 1 in full view", async () => {
    const user = userEvent.setup()
    vi.mocked(updateLineItem).mockResolvedValue(undefined as never)
    renderItem(makeItem({ quantity: 3, total: 81, original_total: 90 }), "full")

    expect(screen.getByTestId("product-row").tagName).toBe("DIV")
    expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText("Quantity for Ceremonial Matcha")).toHaveTextContent("3")
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$90.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$81.00")

    await user.click(
      screen.getByRole("button", { name: "Increase quantity for Ceremonial Matcha" })
    )
    expect(updateLineItem).toHaveBeenCalledWith({ lineId: "line_1", quantity: 4 })
  })

  it("shows a fixed quantity for a subscription line in full view", () => {
    renderItem(
      makeItem({
        quantity: 1,
        metadata: {
          is_subscription: true,
          frequency_interval: "week",
          frequency_value: 4,
        },
      }),
      "full"
    )

    expect(screen.getByTestId("subscription-fixed-quantity")).toHaveTextContent("1")
    expect(
      screen.queryByRole("button", { name: /quantity for Ceremonial Matcha/i })
    ).not.toBeInTheDocument()
  })

  it("shows the quantity stepper, no badge, and a nowrap price above quantity 1 in preview", () => {
    renderItem(
      makeItem({ quantity: 3, total: 81, original_total: 90 }),
      "preview"
    )

    expect(screen.getByTestId("product-row").tagName).toBe("DIV")
    expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Decrease quantity for Ceremonial Matcha" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Increase quantity for Ceremonial Matcha" })
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Quantity for Ceremonial Matcha")).toHaveTextContent("3")
    expect(screen.getByTestId("product-delete-button")).toBeInTheDocument()
    expect(
      screen.getByTestId("product-price").closest(".whitespace-nowrap")
    ).not.toBeNull()
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$90.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$81.00")
  })

  it("shows fixed quantity and no stepper buttons for a subscription preview row", () => {
    renderItem(
      makeItem({
        quantity: 1,
        metadata: {
          is_subscription: true,
          frequency_interval: "week",
          frequency_value: 4,
        },
      }),
      "preview"
    )

    expect(screen.getByTestId("product-row").tagName).toBe("DIV")
    expect(screen.getByTestId("subscription-fixed-quantity")).toHaveTextContent("1")
    expect(
      screen.queryByRole("button", { name: /quantity for Ceremonial Matcha/i })
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("product-delete-button")).toBeInTheDocument()
  })

  it("shows only the plain tin cutout, never the packshot background, for a starter-tin preview row", () => {
    const { container } = renderItem(
      makeItem({
        quantity: 1,
        thumbnail: null,
        variant: {
          id: "var_tin",
          manage_inventory: false,
          metadata: { format: "tin" },
          product: {
            images: [{ url: "/images/products/guirui-tin-and-refill-cutout.webp" }],
            metadata: {
              packshot_background: "/images/products/packshot-bg.webp",
            },
          },
        },
      }),
      "preview"
    )

    const srcs = Array.from(container.querySelectorAll("img")).map((img) =>
      img.getAttribute("src")
    )
    expect(srcs).toContain(
      "/images/products/guirui-tin-cutout.webp?finish=matte-white-studio-v2"
    )
    expect(srcs).not.toContain("/images/products/packshot-bg.webp")
    expect(srcs).toHaveLength(1)
    expect(container.querySelector("img")).toHaveClass("p-[4%]")
    expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()
  })

  it("renders the stepper then the delete button in one non-wrapping row, compact in preview", () => {
    renderItem(makeItem(), "preview")

    const decrease = screen.getByRole("button", {
      name: "Decrease quantity for Ceremonial Matcha",
    })
    const stepper = decrease.parentElement as HTMLElement
    expect(stepper).toHaveClass("h-8")
    expect(stepper).not.toHaveClass("h-control")
    const del = screen.getByTestId("product-delete-button")
    const row = stepper.parentElement as HTMLElement
    expect(row).toHaveClass("flex", "items-center", "gap-3")
    expect(row.className).not.toMatch(/max-xsmall/)
    expect(del.parentElement?.parentElement).toBe(row)
    expect(del.parentElement).toHaveClass("shrink-0")
    expect(
      stepper.compareDocumentPosition(del.parentElement as HTMLElement) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("keeps the default stepper size on the full cart page", () => {
    renderItem(makeItem(), "full")

    const stepper = screen.getByRole("button", {
      name: "Decrease quantity for Ceremonial Matcha",
    }).parentElement as HTMLElement
    expect(stepper).toHaveClass("h-control")
  })

  it("renders inline fixed quantity and Remove action for subscription items in preview", () => {
    renderItem(
      makeItem({
        metadata: {
          is_subscription: true,
          frequency_interval: "week",
          frequency_value: 4,
        },
      }),
      "preview"
    )

    const fixedQty = screen.getByTestId("subscription-fixed-quantity")
    expect(fixedQty).toHaveTextContent("Qty 1")
    expect(fixedQty.parentElement).toHaveClass("flex", "items-center", "text-xs")
    expect(screen.getByText("Remove")).toBeInTheDocument()
  })

  it("overrides the composite thumbnail with the refill-only cutout for a refill preview row", () => {
    const { container } = renderItem(
      makeItem({
        quantity: 1,
        thumbnail: "/images/products/guirui-tin-and-refill-cutout.webp",
        variant: {
          id: "var_refill",
          manage_inventory: false,
          metadata: { format: "refill" },
          product: {
            images: [{ url: "/images/products/guirui-tin-and-refill-cutout.webp" }],
            metadata: {
              packshot_background: "/images/products/packshot-bg.webp",
            },
          },
        },
      }),
      "preview"
    )

    const srcs = Array.from(container.querySelectorAll("img")).map((img) =>
      img.getAttribute("src")
    )
    expect(srcs).toContain(
      "/images/products/guirui-refill-cutout.webp?finish=matte-white-studio-v2"
    )
    expect(srcs.some((src) => src?.includes("guirui-tin-and-refill-cutout"))).toBe(false)
    expect(srcs).not.toContain("/images/products/packshot-bg.webp")
  })
})
