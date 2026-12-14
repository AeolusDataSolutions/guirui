import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { SubscriptionDetail as Data } from "@lib/util/subscription-types"
import type { HttpTypes } from "@medusajs/types"
vi.mock("@lib/data/subscriptions", () => ({ resumeSubscription: vi.fn(), skipNextDelivery: vi.fn(), pauseSubscription: vi.fn(), cancelSubscription: vi.fn(), retryPayment: vi.fn(), selectPaymentMethod: vi.fn(), changeSubscriptionAddress: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), useParams: () => ({ countryCode: "us" }) }))
import SubscriptionDetail from "./subscription-detail"

describe("cancellation of existing subscriptions", () => {
  it.each(["active", "paused", "past_due"])("allows %s subscriptions with a pending case to cancel", (status) => {
    const subscription = { id: "sub_1", status, active_cancellation_case: { id: "case_1", status: "requested" }, frequency_interval: "month", frequency_value: 1, skip_next_cycle: false, reference: "SUB-1", shipping_address: null, payment_method: null } as Data
    render(<SubscriptionDetail subscription={subscription} paymentMethods={null} orders={[]} savedAddresses={[]} region={{ countries: [] } as unknown as HttpTypes.StoreRegion} />)
    expect(screen.getByRole("button", { name: "Cancel subscription" })).toBeInTheDocument()
  })
})

describe("subscription paused because payment failed", () => {
  const detail = (patch: Partial<Data>) => ({ id: "sub_1", status: "paused", active_cancellation_case: null, frequency_interval: "month", frequency_value: 1, skip_next_cycle: false, reference: "SUB-1", shipping_address: null, payment_method: null, ...patch }) as Data
  const show = (subscription: Data) => render(<SubscriptionDetail subscription={subscription} paymentMethods={null} orders={[]} savedAddresses={[]} region={{ countries: [] } as unknown as HttpTypes.StoreRegion} />)

  it("explains what happened and what resuming does", () => {
    show(detail({ paused_for_payment: true }))
    const notice = screen.getByTestId("paused-for-payment")
    expect(notice).toHaveTextContent("We could not take the payment for your last refill")
    expect(notice).toHaveTextContent("canceled that refill")
    expect(notice).toHaveTextContent("add a new card or choose a saved one below, then resume")
    expect(notice).toHaveTextContent("Resuming does not charge you for the missed refill")
    expect(notice).toHaveTextContent("The next refill follows your usual schedule")
    expect(screen.getByRole("button", { name: "Resume subscription" })).toBeInTheDocument()
  })

  it.each([
    ["an ordinary pause", detail({ paused_for_payment: false })],
    ["a payload without the flag", detail({})],
    ["an active subscription", detail({ status: "active", paused_for_payment: true })],
  ])("shows no notice for %s", (_name, subscription) => {
    show(subscription)
    expect(screen.queryByTestId("paused-for-payment")).not.toBeInTheDocument()
  })
})
