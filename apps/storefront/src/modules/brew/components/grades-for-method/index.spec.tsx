import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { PREP_METHODS } from "@lib/preparation"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import GradesForMethod, { GradesForMethodView } from "./index"

vi.mock("@lib/data/regions", () => ({ getRegion: vi.fn() }))
vi.mock("@lib/data/products", () => ({ listProducts: vi.fn() }))

vi.mock("@modules/products/components/product-preview", () => ({
  default: ({ product }: { product: { title: string } }) => (
    <div data-testid="preview">{product.title}</div>
  ),
}))

const region = { id: "reg_1" } as never
const product = (title: string) => ({ id: title, title, handle: title }) as never

describe("GradesForMethodView", () => {
  const method = PREP_METHODS.usucha

  it("renders the eyebrow, heading and one card per product", () => {
    render(
      <GradesForMethodView
        method={method}
        products={[product("Ridge"), product("Estate")]}
        region={region}
      />
    )
    expect(screen.getByText("Best with")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 2, name: `Grades for ${method.name}` })
    ).toBeInTheDocument()
    expect(screen.getAllByTestId("preview")).toHaveLength(2)
  })

  it("renders nothing without products", () => {
    const { container } = render(
      <GradesForMethodView method={method} products={[]} region={region} />
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe("GradesForMethod", () => {
  const method = PREP_METHODS.usucha

  it("renders nothing when the catalog request fails", async () => {
    vi.mocked(getRegion).mockResolvedValue(region)
    vi.mocked(listProducts).mockRejectedValue(new Error("boom"))
    expect(await GradesForMethod({ method, countryCode: "us" })).toBeNull()
  })

  it("renders nothing without a region", async () => {
    vi.mocked(getRegion).mockResolvedValue(null)
    expect(await GradesForMethod({ method, countryCode: "zz" })).toBeNull()
  })

  it("renders only the matching grades", async () => {
    vi.mocked(getRegion).mockResolvedValue(region)
    vi.mocked(listProducts).mockResolvedValue({
      response: {
        count: 2,
        products: [
          { id: "a", title: "Ridge", metadata: { grade_level: 4 } },
          { id: "b", title: "Roast", metadata: { grade_level: 1 } },
        ],
      },
      nextPage: null,
    } as never)
    render(await GradesForMethod({ method, countryCode: "us" }))
    expect(screen.getAllByTestId("preview")).toHaveLength(1)
    expect(screen.getByText("Ridge")).toBeInTheDocument()
  })
})
