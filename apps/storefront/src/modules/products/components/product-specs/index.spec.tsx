import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import ProductSpecs from "./index"

const product = (metadata: Record<string, unknown>) =>
  ({ id: "prod_1", metadata }) as never

describe("ProductSpecs Serving row", () => {
  it("shows usucha and koicha doses for matcha", () => {
    render(
      <ProductSpecs
        product={product({ grade_level: 2, grade_name: "Daily", kind: "matcha" })}
      />
    )
    expect(screen.getByText("Serving")).toBeInTheDocument()
    expect(screen.getByText("Usucha 2 g · Koicha 4 g")).toBeInTheDocument()
  })

  it("shows the latte dose for hojicha", () => {
    render(
      <ProductSpecs
        product={product({ grade_level: 1, grade_name: "Roast", kind: "hojicha" })}
      />
    )
    expect(screen.getByText("Latte 2–3 g")).toBeInTheDocument()
  })

  it("has no Serving row for non-grade products", () => {
    render(<ProductSpecs product={product({ kind: "bundle", contents: ["Bowl"] })} />)
    expect(screen.queryByText("Serving")).toBeNull()
  })
})
