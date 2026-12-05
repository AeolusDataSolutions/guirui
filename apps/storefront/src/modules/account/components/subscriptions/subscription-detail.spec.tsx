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
