import type { HttpTypes } from "@medusajs/types"
import { act, fireEvent, render, screen } from "@testing-library/react"
import React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import PaymentWrapper from "../../payment-wrapper"
import ShippingAddress from "../index"

const addressOptionsLog: unknown[] = []
let latestOnChange: ((event: { value: unknown }) => void) | null = null

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-elements">{children}</div>
  ),
  AddressElement: ({
    options,
    onChange,
  }: {
    options: unknown
    onChange: (event: { value: unknown }) => void
  }) => {
    addressOptionsLog.push(options)
    latestOnChange = onChange
    return <div data-testid="mock-address-element" />
  },
  PaymentElement: () => <div data-testid="mock-payment-element" />,
}))

vi.mock("@lib/stripe", () => ({
  STRIPE_APPEARANCE: {},
  stripeForProvider: vi.fn(() => ({
    key: "pk_test_123",
    promise: Promise.resolve({}),
  })),
  stripeForRegion: vi.fn(() => Promise.resolve({})),
}))

vi.mock("../../address-select", () => ({
  default: ({
    addresses,
    onSelect,
  }: {
    addresses: HttpTypes.StoreCustomerAddress[]
    onSelect: (addr: HttpTypes.StoreCartAddress) => void
  }) => (
    <button
      type="button"
      data-testid="mock-select-saved"
      onClick={() => onSelect(addresses[0] as unknown as HttpTypes.StoreCartAddress)}
    >
      Select saved
    </button>
  ),
}))

function makeCart(overrides: Partial<HttpTypes.StoreCart> = {}): HttpTypes.StoreCart {
  return {
    id: "cart_1",
    currency_code: "usd",
    region: {
      id: "reg_us",
      countries: [{ iso_2: "us" }],
    },
    shipping_address: {
      first_name: "",
      last_name: "",
      address_1: "",
      address_2: "",
      postal_code: "",
      city: "",
      country_code: "us",
      province: "",
    },
    email: "",
    ...overrides,
  } as unknown as HttpTypes.StoreCart
}

describe("ShippingAddress", () => {
  beforeEach(() => {
    addressOptionsLog.length = 0
    latestOnChange = null
  })

  it("preserves typed address, company, email, phone, and Stripe options identity when cart refetches (e.g. applying a coupon)", () => {
    const initialCart = makeCart()
    const { container, rerender } = render(
      <ShippingAddress
        customer={null}
        cart={initialCart}
        checked={true}
        onChange={() => {}}
      />
    )

    const optionsBefore = addressOptionsLog[addressOptionsLog.length - 1]

    // Simulate user typing into Stripe AddressElement and sibling inputs.
    act(() => {
      latestOnChange?.({
        value: {
          firstName: "Mei",
          lastName: "Lin",
          address: {
            line1: "1209 Mountain Road Place NE",
            line2: "Suite B",
            city: "Albuquerque",
            state: "NM",
            postal_code: "87110",
            country: "US",
          },
        },
      })
    })

    fireEvent.change(screen.getByTestId("shipping-company-input"), {
      target: { value: "Guirui" },
    })
    fireEvent.change(screen.getByTestId("shipping-email-input"), {
      target: { value: "mei@example.com" },
    })
    fireEvent.change(screen.getByTestId("shipping-phone-input"), {
      target: { value: "5551234567" },
    })

    // Simulate cart refetch after applying a coupon code: brand-new cart &
    // shipping_address objects with identical empty server values.
    const refetchedCart = makeCart({
      promotions: [{ id: "promo_1", code: "MEI15" }],
    } as Partial<HttpTypes.StoreCart>)

    rerender(
      <ShippingAddress
        customer={null}
        cart={refetchedCart}
        checked={true}
        onChange={() => {}}
      />
    )

    const optionsAfter = addressOptionsLog[addressOptionsLog.length - 1]
    expect(optionsAfter).toBe(optionsBefore)

    const hidden = (name: string) =>
      (container.querySelector(`input[name="${name}"]`) as HTMLInputElement | null)?.value

    expect(hidden("shipping_address.first_name")).toBe("Mei")
    expect(hidden("shipping_address.last_name")).toBe("Lin")
    expect(hidden("shipping_address.address_1")).toBe("1209 Mountain Road Place NE")
    expect(hidden("shipping_address.address_2")).toBe("Suite B")
    expect(hidden("shipping_address.city")).toBe("Albuquerque")
    expect(hidden("shipping_address.province")).toBe("NM")
    expect(hidden("shipping_address.postal_code")).toBe("87110")
    expect(screen.getByTestId("shipping-company-input")).toHaveValue("Guirui")
    expect(screen.getByTestId("shipping-email-input")).toHaveValue("mei@example.com")
    expect(screen.getByTestId("shipping-phone-input")).toHaveValue("5551234567")
  })

  it("updates address fields and bumps Stripe options when selecting a saved address", () => {
    const customer = {
      first_name: "Mei",
      email: "mei@example.com",
      addresses: [
        {
          id: "addr_1",
          first_name: "Mei",
          last_name: "Lin",
          address_1: "100 Main St",
          address_2: "",
          city: "Portland",
          province: "OR",
          postal_code: "97201",
          country_code: "us",
          phone: "5035551234",
          company: "Tea Co",
        },
      ],
    } as unknown as HttpTypes.StoreCustomer

    const { container } = render(
      <ShippingAddress
        customer={customer}
        cart={makeCart()}
        checked={true}
        onChange={() => {}}
      />
    )

    const optionsBefore = addressOptionsLog[addressOptionsLog.length - 1]
    fireEvent.click(screen.getByTestId("mock-select-saved"))
    const optionsAfter = addressOptionsLog[addressOptionsLog.length - 1]

    expect(optionsAfter).not.toBe(optionsBefore)
    const hidden = (name: string) =>
      (container.querySelector(`input[name="${name}"]`) as HTMLInputElement | null)?.value
    expect(hidden("shipping_address.address_1")).toBe("100 Main St")
    expect(hidden("shipping_address.city")).toBe("Portland")
  })

  it("mounts AddressElement and PaymentElement in one shared Elements group inside PaymentWrapper", () => {
    const cart = makeCart()
    render(
      <PaymentWrapper cart={cart}>
        <ShippingAddress
          customer={null}
          cart={cart}
          checked={true}
          onChange={() => {}}
        />
      </PaymentWrapper>
    )

    const elements = screen.getAllByTestId("mock-elements")
    expect(elements).toHaveLength(1)
    expect(screen.getAllByTestId("mock-payment-element")).toHaveLength(1)
    const addressEl = screen.getByTestId("mock-address-element")
    expect(elements[0].contains(addressEl)).toBe(true)
  })
})
