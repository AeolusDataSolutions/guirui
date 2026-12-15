import { act, render, screen } from "@testing-library/react"
import React, { useEffect } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import PaymentWrapper from "./index"
import { useCheckoutPayment } from "./checkout-payment-context"

const US = "pp_stripe_stripe"
const CA = "pp_stripe_stripe-ca"
const MANUAL = "pp_system_default"

const mocks = vi.hoisted(() => ({
  mounts: 0,
  unmounts: 0,
  elementsProps: [] as { stripe: unknown; options: Record<string, unknown> }[],
  usPromise: { account: "us" },
  caPromise: { account: "ca" },
}))

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({
    children,
    stripe,
    options,
  }: {
    children: React.ReactNode
    stripe: unknown
    options: Record<string, unknown>
  }) => {
    mocks.elementsProps.push({ stripe, options })
    useEffect(() => {
      mocks.mounts += 1
      return () => {
        mocks.unmounts += 1
      }
    }, [])
    return <div data-testid="elements">{children}</div>
  },
  PaymentElement: () => <div data-testid="hidden-payment-element" />,
}))

vi.mock("@lib/stripe", () => ({
  STRIPE_APPEARANCE: {},
  stripeForProvider: (id?: string) =>
    id === "pp_stripe_stripe-ca"
      ? { key: "pk_ca", promise: mocks.caPromise }
      : { key: "pk_us", promise: mocks.usPromise },
  stripeForRegion: (currency?: string | null) =>
    currency === "cad" ? mocks.caPromise : mocks.usPromise,
}))

type CartOver = Record<string, unknown>
const makeCart = (over: CartOver = {}) =>
  ({
    id: "cart_1",
    currency_code: "usd",
    total: 112.5,
    items: [],
    region: { countries: [{ iso_2: "us" }] },
    payment_collection: { payment_sessions: [] },
    ...over,
  }) as never

const pendingSession = (provider = US) => ({
  payment_collection: {
    payment_sessions: [
      {
        id: "payses_1",
        provider_id: provider,
        status: "pending",
        data: { client_secret: "pi_1_secret_a" },
      },
    ],
  },
})

const last = () => mocks.elementsProps[mocks.elementsProps.length - 1]

const Select = ({ id }: { id: string }) => {
  const { selectProvider } = useCheckoutPayment()
  return <button onClick={() => selectProvider(id)}>pick {id}</button>
}

describe("PaymentWrapper (deferred intent)", () => {
  beforeEach(() => {
    mocks.mounts = 0
    mocks.unmounts = 0
    mocks.elementsProps.length = 0
  })

  it("renders one deferred Elements without a client secret even when a pending session exists", () => {
    render(
      <PaymentWrapper
        cart={makeCart(pendingSession())}
        availablePaymentMethods={[{ id: US }]}
      >
        <span>child</span>
      </PaymentWrapper>
    )

    expect(screen.getAllByTestId("elements")).toHaveLength(1)
    expect(last().options).toMatchObject({
      mode: "payment",
      amount: 11250,
      currency: "usd",
    })
    expect(last().options).not.toHaveProperty("clientSecret")
    expect(last().options).not.toHaveProperty("paymentMethodTypes")
    expect(last().options).not.toHaveProperty("setupFutureUsage")
    expect(last().stripe).toBe(mocks.usPromise)
  })

  it("does not remount when the session or the total changes, and updates the amount", () => {
    const ui = (cart: never) => (
      <PaymentWrapper cart={cart} availablePaymentMethods={[{ id: US }]}>
        <span>child</span>
      </PaymentWrapper>
    )
    const { rerender } = render(ui(makeCart(pendingSession())))

    rerender(ui(makeCart({ total: 200 })))
    rerender(
      ui(
        makeCart({
          total: 150.25,
          payment_collection: {
            payment_sessions: [
              {
                id: "payses_2",
                provider_id: US,
                status: "pending",
                data: { client_secret: "pi_2_secret_b" },
              },
            ],
          },
        })
      )
    )

    expect(mocks.mounts).toBe(1)
    expect(mocks.unmounts).toBe(0)
    expect(last().options).toMatchObject({ amount: 15025 })
  })

  it("keeps the same options object while nothing relevant changes", () => {
    const ui = (cart: never) => (
      <PaymentWrapper cart={cart} availablePaymentMethods={[{ id: US }]}>
        <span>child</span>
      </PaymentWrapper>
    )
    const { rerender } = render(ui(makeCart()))
    const first = last().options
    rerender(ui(makeCart({ shipping_methods: [{ id: "sm" }] })))
    expect(last().options).toBe(first)
  })

  it("asks to save the card for renewals on subscription carts", () => {
    render(
      <PaymentWrapper
        cart={makeCart({
          items: [{ id: "li_1", metadata: { is_subscription: true } }],
        })}
        availablePaymentMethods={[{ id: US }]}
      >
        <span>child</span>
      </PaymentWrapper>
    )
    expect(last().options).toMatchObject({ setupFutureUsage: "off_session" })
  })

  it("uses the Stripe account of the available provider (Canada)", () => {
    render(
      <PaymentWrapper
        cart={makeCart({ currency_code: "cad" })}
        availablePaymentMethods={[{ id: CA }]}
      >
        <span>child</span>
      </PaymentWrapper>
    )
    expect(last().stripe).toBe(mocks.caPromise)
  })

  it("follows the selected provider and remounts only when the account changes", () => {
    render(
      <PaymentWrapper
        cart={makeCart()}
        availablePaymentMethods={[{ id: US }, { id: CA }]}
      >
        <Select id={CA} />
        <Select id={US} />
      </PaymentWrapper>
    )
    expect(last().stripe).toBe(mocks.usPromise)

    act(() => screen.getByText(`pick ${CA}`).click())
    expect(last().stripe).toBe(mocks.caPromise)
    expect(mocks.mounts).toBe(2)

    act(() => screen.getByText(`pick ${US}`).click())
    expect(last().stripe).toBe(mocks.usPromise)
    expect(mocks.mounts).toBe(3)
  })

  it("keeps a hidden Payment Element only while no real one is mounted", () => {
    const { rerender } = render(
      <PaymentWrapper
        cart={makeCart()}
        availablePaymentMethods={[{ id: US }, { id: MANUAL }]}
      >
        <Select id={US} />
      </PaymentWrapper>
    )
    expect(screen.getAllByTestId("hidden-payment-element")).toHaveLength(1)

    act(() => screen.getByText(`pick ${US}`).click())
    expect(screen.queryByTestId("hidden-payment-element")).toBeNull()

    rerender(
      <PaymentWrapper
        cart={makeCart()}
        availablePaymentMethods={[{ id: US }, { id: MANUAL }]}
      >
        <Select id={US} />
      </PaymentWrapper>
    )
    expect(screen.queryByTestId("hidden-payment-element")).toBeNull()
  })

  it("preselects the only method for the context", () => {
    const Probe = () => {
      const { selectedProviderId } = useCheckoutPayment()
      return <span data-testid="selected">{selectedProviderId}</span>
    }
    render(
      <PaymentWrapper cart={makeCart()} availablePaymentMethods={[{ id: US }]}>
        <Probe />
      </PaymentWrapper>
    )
    expect(screen.getByTestId("selected")).toHaveTextContent(US)
  })

  it("does not mount a hidden Payment Element when an empty cart (total 0, no gift card) already mounts Stripe", () => {
    const { rerender } = render(
      <PaymentWrapper
        cart={makeCart({ total: 0 })}
        availablePaymentMethods={[{ id: US }]}
      >
        <span>child</span>
      </PaymentWrapper>
    )
    expect(screen.queryByTestId("hidden-payment-element")).toBeNull()

    // When a gift card covers the full total, Payment hides its real element,
    // so the hidden fallback mounts for address autocomplete.
    rerender(
      <PaymentWrapper
        cart={makeCart({ total: 0, gift_cards: [{ id: "gc_1" }] })}
        availablePaymentMethods={[{ id: US }]}
      >
        <span>child</span>
      </PaymentWrapper>
    )
    expect(screen.getAllByTestId("hidden-payment-element")).toHaveLength(1)
  })
})
