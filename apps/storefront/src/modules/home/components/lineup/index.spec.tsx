import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { HttpTypes } from "@medusajs/types"
import Lineup from "./index"

vi.mock("@modules/products/components/product-preview", () => ({
  __esModule: true,
  default: ({ product }: { product: HttpTypes.StoreProduct }) => (
    <div data-testid={`preview-${product.handle}`}>{product.title}</div>
  ),
}))

const region = {
  id: "reg_us",
  currency_code: "usd",
} as HttpTypes.StoreRegion

function tea(handle: string, title: string): HttpTypes.StoreProduct {
  return {
    id: `prod_${handle}`,
    handle,
    title,
    metadata: { kind: handle === "roasted-hojicha" ? "hojicha" : "matcha" },
    options: [
      {
        id: `opt_${handle}`,
        title: "Format",
        values: [
          { id: "val_tin", value: "Refillable Tin + 30g Refill" },
          { id: "val_refill", value: "30g Refill" },
        ],
      },
    ],
    variants: [
      {
        id: `var_${handle}_tin`,
        title: "Refillable Tin + 30g Refill",
        metadata: { format: "tin", net_grams: 30 },
        options: [{ option_id: `opt_${handle}`, value: "Refillable Tin + 30g Refill" }],
      },
      {
        id: `var_${handle}_refill`,
        title: "30g Refill",
        metadata: { format: "refill", net_grams: 30 },
        options: [{ option_id: `opt_${handle}`, value: "30g Refill" }],
      },
    ],
  } as unknown as HttpTypes.StoreProduct
}

describe("Lineup", () => {
  it("renders the three core retail products without separate refill cards", () => {
    const products = [
      tea("ceremonial-matcha", "Ceremonial Matcha"),
      tea("roasted-hojicha", "Roasted Hojicha"),
      {
        id: "prod_set",
        handle: "ritual-preparation-set",
        title: "Ritual Preparation Set",
      } as HttpTypes.StoreProduct,
    ]

    render(<Lineup products={products} region={region} />)

    expect(screen.getByTestId("lineup-ceremonial-matcha")).toBeInTheDocument()
    expect(screen.getByTestId("lineup-roasted-hojicha")).toBeInTheDocument()
    expect(screen.getByTestId("lineup-ritual-preparation-set")).toBeInTheDocument()
    expect(screen.queryByTestId("lineup-ceremonial-matcha-refill")).not.toBeInTheDocument()
    expect(screen.queryByTestId("lineup-roasted-hojicha-refill")).not.toBeInTheDocument()

    const refills = screen.getByTestId("lineup-refills")
    expect(refills).toHaveTextContent("Keep the tin, refill the tea")
    expect(
      screen.getByRole("link", { name: "Shop Ceremonial Matcha refill" })
    ).toHaveAttribute("href", "/us/products/ceremonial-matcha?v_id=var_ceremonial-matcha_refill")
    expect(
      screen.getByRole("link", { name: "Shop Roasted Hojicha refill" })
    ).toHaveAttribute("href", "/us/products/roasted-hojicha?v_id=var_roasted-hojicha_refill")
  })
})
