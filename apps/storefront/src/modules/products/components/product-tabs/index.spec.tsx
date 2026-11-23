import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import ProductTabs from "./index"

const product = (metadata: Record<string, unknown>) =>
  ({ id: "prod_1", metadata }) as never

describe("ProductTabs", () => {
  it("has no How to brew tab for a matcha grade, and keeps Storage & freshness", () => {
    render(
      <ProductTabs
        product={product({ grade_level: 2, grade_name: "Daily", kind: "matcha" })}
      />
    )
    expect(screen.queryByText("How to brew")).toBeNull()
    expect(screen.getByText("Storage & freshness")).toBeInTheDocument()
  })

  it("keeps the Care tab for teaware with care metadata", () => {
    render(
      <ProductTabs product={product({ kind: "teaware", care: "Rinse and air dry." })} />
    )
    expect(screen.getByText("Care")).toBeInTheDocument()
    expect(screen.queryByText("How to brew")).toBeNull()
  })
})
