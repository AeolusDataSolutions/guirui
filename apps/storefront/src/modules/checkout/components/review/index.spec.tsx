import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import Review from "./index"

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("step=review"),
}))
vi.mock("../payment-button", () => ({
  default: () => <button data-testid="submit-order-button">Place order</button>,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

const base = {
  id: "cart_1",
  total: 5000,
  shipping_address: { id: "addr_1" },
  shipping_methods: [{ id: "sm_1" }],
}

const withSessions = (sessions: unknown[]) =>
  ({ ...base, payment_collection: { payment_sessions: sessions } }) as never

describe("Review completeness", () => {
  it("is complete with a pending payment session", () => {
    render(
      <Review
        cart={withSessions([{ id: "s1", provider_id: "pp_x", status: "pending" }])}
      />
    )
    expect(screen.getByTestId("submit-order-button")).toBeTruthy()
  })

  it("is not complete when the payment collection has no sessions", () => {
    render(<Review cart={withSessions([])} />)
    expect(screen.queryByTestId("submit-order-button")).toBeNull()
  })

  it("is not complete when only non-pending sessions remain", () => {
    render(
      <Review
        cart={withSessions([
          { id: "s1", provider_id: "pp_x", status: "canceled" },
        ])}
      />
    )
    expect(screen.queryByTestId("submit-order-button")).toBeNull()
  })

  it("is complete when paid by gift card", () => {
    render(
      <Review
        cart={
          {
            ...base,
            total: 0,
            gift_cards: [{ id: "gc_1" }],
          } as never
        }
      />
    )
    expect(screen.getByTestId("submit-order-button")).toBeTruthy()
  })
})
