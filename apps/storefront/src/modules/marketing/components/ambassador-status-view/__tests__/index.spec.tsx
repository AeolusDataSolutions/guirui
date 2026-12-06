import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import AmbassadorStatusView from "../index"

describe("AmbassadorStatusView", () => {
  it("renders referral code, accrued balance, pending count, and payout history", () => {
    render(
      <AmbassadorStatusView
        data={{
          ambassador: {
            name: "Mei Qi",
            email: "mei@example.com",
            country: "CA",
            code: "MEI15",
            status: "active",
            payout_method: "Interac e-Transfer",
            payout_to: "pay@example.com",
            share_links: [
              { country: "US", url: "https://guiruimatcha.com/us?ref=MEI15" },
              { country: "CA", url: "https://guiruimatcha.com/ca?ref=MEI15" },
            ],
          },
          as_of: "2026-12-05",
          currencies: [
            {
              currency_code: "cad",
              eligible_order_count: 2,
              pending_order_count: 1,
              pending_commission: 12.5,
              lifetime_commission: 60,
              total_paid: 20,
              balance: 40,
              threshold: 35,
              meets_threshold: true,
              payout_due: 40,
            },
          ],
          payouts: [
            {
              id: "pay_1",
              period: "2026-11",
              amount: 20,
              currency_code: "cad",
              reference: "INT-99",
              paid_at: "2026-12-02T00:00:00Z",
            },
          ],
        }}
      />
    )

    const root = screen.getByTestId("ambassador-status-dashboard")
    expect(root).toHaveTextContent("MEI15")
    expect(root).toHaveTextContent("Interac e-Transfer")
    expect(root).toHaveTextContent("pay@example.com")
    expect(root).toHaveTextContent("CAD 40.00")
    expect(root).toHaveTextContent("CAD 12.50 (1 order)")
    expect(root).toHaveTextContent("2026-11")
    expect(root).toHaveTextContent("INT-99")
  })
})
