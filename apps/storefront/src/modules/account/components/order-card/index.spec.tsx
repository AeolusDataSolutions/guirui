import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { HttpTypes } from "@medusajs/types"

vi.mock("@modules/products/components/thumbnail", () => ({ default: () => null }))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

import OrderCard from "./index"

const order = (extra: Record<string, unknown> = {}) =>
  ({
    id: "order_1",
    display_id: 9,
    created_at: "2026-12-10T15:31:35.000Z",
    total: 45,
    currency_code: "usd",
    items: [],
    ...extra,
  }) as unknown as HttpTypes.StoreOrder

describe("OrderCard", () => {
  it("shows the public order code, never the sequential number", () => {
    render(<OrderCard order={order({ order_code: { code: "GR-7K3M9Q" } })} />)
    expect(screen.getByTestId("order-display-id")).toHaveTextContent("GR-7K3M9Q")
    expect(screen.queryByText(/#9/)).not.toBeInTheDocument()
  })

  it("falls back to #display_id when there is no code", () => {
    render(<OrderCard order={order()} />)
    expect(screen.getByTestId("order-display-id")).toHaveTextContent("#9")
  })
})
