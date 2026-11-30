import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { PREP_METHODS } from "@lib/preparation"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import TeasForMethod, { TeasForMethodView } from "./index"

vi.mock("@lib/data/regions", () => ({ getRegion: vi.fn() }))
vi.mock("@lib/data/products", () => ({ listProducts: vi.fn() }))

vi.mock("@modules/products/components/product-preview", () => ({
  default: ({ product }: { product: { title: string } }) => (
    <div data-testid="preview">{product.title}</div>
  ),
}))

const region = { id: "reg_1" } as never
const product = (title: string) => ({ id: title, title, handle: title }) as never

describe("TeasForMethodView", () => {
  const method = PREP_METHODS.usucha

  it("renders the eyebrow, heading and one card per product", () => {
    render(
      <TeasForMethodView
        method={method}
        products={[product("Ceremonial Matcha")]}
        region={region}
      />
    )
    expect(screen.getByText("Best with")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 2, name: `Tea for ${method.name}` })
    ).toBeInTheDocument()
    expect(screen.getAllByTestId("preview")).toHaveLength(1)
  })

  it("renders nothing without products", () => {
    const { container } = render(
      <TeasForMethodView method={method} products={[]} region={region} />
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe("TeasForMethod", () => {
  const method = PREP_METHODS.usucha

  it("renders nothing when the catalog request fails", async () => {
    vi.mocked(getRegion).mockResolvedValue(region)
    vi.mocked(listProducts).mockRejectedValue(new Error("boom"))
    expect(await TeasForMethod({ method, countryCode: "us" })).toBeNull()
  })

  it("renders nothing without a region", async () => {
    vi.mocked(getRegion).mockResolvedValue(null)
    expect(await TeasForMethod({ method, countryCode: "zz" })).toBeNull()
  })

  it("renders only the matching retail tea", async () => {
    vi.mocked(getRegion).mockResolvedValue(region)
    vi.mocked(listProducts).mockResolvedValue({
      response: {
        count: 2,
        products: [
          { id: "a", handle: "ceremonial-matcha", title: "Ceremonial Matcha", metadata: { kind: "matcha" } },
          { id: "b", handle: "roasted-hojicha", title: "Roasted Hojicha", metadata: { kind: "hojicha" } },
        ],
      },
      nextPage: null,
    } as never)
    render(await TeasForMethod({ method, countryCode: "us" }))
    expect(screen.getAllByTestId("preview")).toHaveLength(1)
    expect(screen.getByText("Ceremonial Matcha")).toBeInTheDocument()
  })
})
