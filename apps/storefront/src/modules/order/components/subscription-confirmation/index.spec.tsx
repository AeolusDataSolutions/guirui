import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import SubscriptionConfirmation from "./index"

const state = vi.hoisted(() => ({
  subscriptions: [] as Array<Record<string, unknown>>,
}))

vi.mock("@lib/data/subscriptions", () => ({
  listOrderSubscriptions: vi.fn(async () => state.subscriptions),
}))

vi.mock("@modules/account/components/subscription-sign-in", () => ({
  default: (props: {
    mode?: string
    orderId?: string
    subscriptionId?: string | null
    lockedEmail?: string
    destination?: string
    defaultEmail?: string
  }) => (
    <div
      data-testid="subscription-verify-form"
      data-mode={props.mode ?? ""}
      data-order-id={props.orderId ?? ""}
      data-subscription-id={props.subscriptionId ?? ""}
      data-locked-email={props.lockedEmail ?? ""}
      data-destination={props.destination ?? ""}
      data-default-email={props.defaultEmail ?? ""}
    />
  ),
}))

vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "ca" }),
}))

const order = {
  id: "order_1",
  display_id: 1,
  email: "buyer@example.com",
  currency_code: "cad",
  created_at: "2026-12-10T00:00:00Z",
  items: [
    {
      id: "line_1",
      quantity: 1,
      metadata: {
        is_subscription: true,
        frequency_interval: "week",
        frequency_value: 4,
      },
      variant: { sku: "GR-CM-R30" },
    },
  ],
} as unknown as HttpTypes.StoreOrder

async function renderConfirmation(props: {
  guest: boolean
  emailSignInEnabled?: boolean
  order?: HttpTypes.StoreOrder
}) {
  const ui = await SubscriptionConfirmation({
    order: props.order ?? order,
    subscriptionId: null,
    ...props,
  })
  return render(ui)
}

const subscription = (over: Record<string, unknown> = {}) => ({
  id: "sub_1",
  frequency_interval: "week",
  frequency_value: 4,
  next_renewal_at: null,
  effective_next_renewal_at: null,
  variant_title: null,
  ...over,
})

describe("SubscriptionConfirmation post-purchase verification", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "true")
    state.subscriptions = [subscription()]
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("shows the verify form instead of the manage link for a guest when email sign-in is enabled", async () => {
    await renderConfirmation({ guest: true, emailSignInEnabled: true })

    expect(
      screen.getByText("Verify your email to manage your subscription")
    ).toBeInTheDocument()
    expect(screen.getByTestId("subscription-verify-form")).toBeInTheDocument()
    expect(
      screen.queryByTestId("manage-subscription-link")
    ).not.toBeInTheDocument()
    const form = screen.getByTestId("subscription-verify-form")
    expect(form).toHaveAttribute("data-mode", "order")
    expect(form).toHaveAttribute("data-order-id", "order_1")
    expect(form).toHaveAttribute("data-locked-email", "buyer@example.com")
    expect(form).toHaveAttribute("data-subscription-id", "sub_1")
  })

  it("keeps the manage link for a guest when email sign-in is disabled", async () => {
    await renderConfirmation({ guest: true, emailSignInEnabled: false })

    expect(screen.getByTestId("manage-subscription-link")).toBeInTheDocument()
    expect(
      screen.queryByTestId("subscription-verify-form")
    ).not.toBeInTheDocument()
  })

  it("keeps the manage link for a signed-in buyer when email sign-in is enabled", async () => {
    await renderConfirmation({ guest: false, emailSignInEnabled: true })

    expect(screen.getByTestId("manage-subscription-link")).toBeInTheDocument()
    expect(
      screen.queryByTestId("subscription-verify-form")
    ).not.toBeInTheDocument()
  })

  it("renders one block for every subscription started by a mixed order", async () => {
    const mixedOrder = {
      ...order,
      items: [
        {
          id: "line_tin",
          product_id: "prod_1",
          variant_id: "var_tin",
          quantity: 1,
          metadata: {
            is_subscription: true,
            frequency_interval: "week",
            frequency_value: 4,
          },
          variant: { sku: "GR-CM-T30", title: "Refillable Tin" },
          variant_title: "Refillable Tin",
          product_title: "Ceremonial Matcha",
        },
        {
          id: "line_refill",
          product_id: "prod_2",
          variant_id: "var_refill",
          quantity: 1,
          metadata: {
            is_subscription: true,
            frequency_interval: "month",
            frequency_value: 1,
          },
          variant: { sku: "GR-HJ-R30", title: "30g Refill" },
          variant_title: "30g Refill",
          product_title: "Hojicha",
        },
        { id: "line_plain", quantity: 2, metadata: null },
      ],
    } as unknown as HttpTypes.StoreOrder
    state.subscriptions = [
      subscription({
        id: "sub_1",
        product_id: "prod_1",
        variant_id: "var_tin",
        frequency_interval: "week",
        frequency_value: 4,
      }),
      subscription({
        id: "sub_2",
        product_id: "prod_2",
        variant_id: "var_refill",
        frequency_interval: "month",
        frequency_value: 1,
      }),
    ]

    await renderConfirmation({ guest: false, order: mixedOrder })

    expect(screen.getByText("Your subscriptions are set up.")).toBeInTheDocument()
    expect(screen.getAllByTestId("subscription-confirmation-block")).toHaveLength(2)
    expect(screen.getByText("Ceremonial Matcha")).toBeInTheDocument()
    expect(screen.getByText("Hojicha")).toBeInTheDocument()
    expect(screen.getAllByTestId("manage-subscription-link")).toHaveLength(2)
  })
})
