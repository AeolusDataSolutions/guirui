import { addCustomerAddress, updateCustomerAddress } from "@lib/data/customer"
import { stripeForRegion } from "@lib/stripe"
import type { HttpTypes } from "@medusajs/types"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import ProfileBillingAddress from "../../profile-billing-address"
import AddressForm from "../address-form"

vi.mock("@lib/data/customer", () => ({
  addCustomerAddress: vi.fn(),
  updateCustomerAddress: vi.fn(),
}))

vi.mock("@lib/stripe", () => ({
  STRIPE_APPEARANCE: {},
  stripeForRegion: vi.fn(),
}))

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => <div data-testid="payment-element" />,
  AddressElement: ({
    options,
    onChange,
    onLoadError,
  }: {
    options: { autocomplete: { mode: string }; allowedCountries: string[] }
    onChange: (event: unknown) => void
    onLoadError: () => void
  }) => (
    <>
      <button
        type="button"
        onClick={() =>
          onChange({
            value: {
              firstName: "Ana",
              lastName: "Lee",
              address: {
                line1: "123 Main St",
                country: "CA",
                city: "Vancouver",
                state: "BC",
                postal_code: "V6B 1A1",
              },
            },
          })
        }
      >
        {options.autocomplete.mode} {options.allowedCountries.join(",")}
      </button>
      <button type="button" onClick={onLoadError}>
        Fail loading
      </button>
    </>
  ),
}))

const region = {
  currency_code: "cad",
  countries: [
    { iso_2: "us", display_name: "United States" },
    { iso_2: "ca", display_name: "Canada" },
  ],
} as HttpTypes.StoreRegion

const address = {
  id: "ca_1",
  first_name: "Ana",
  last_name: "Lee",
  address_1: "456 West St",
  country_code: "ca",
  city: "Vancouver",
  postal_code: "V6B 1A1",
} as HttpTypes.StoreCustomerAddress

const submitted = (mock: typeof addCustomerAddress, call = 0) =>
  Object.fromEntries(vi.mocked(mock).mock.calls[call][1])

describe("Account address forms", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(stripeForRegion).mockReturnValue(Promise.resolve({}) as never)
  })

  it("checks the iframe values, then submits flat customer fields and closes", async () => {
    const close = vi.fn()
    vi.mocked(addCustomerAddress).mockResolvedValue({
      success: true,
      error: null,
    })
    render(<AddressForm region={region} close={close} />)
    fireEvent.click(screen.getByText("Save"))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "complete your name"
    )
    expect(addCustomerAddress).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText("automatic US,CA"))
    fireEvent.change(screen.getByLabelText("Company"), {
      target: { value: "Cedar" },
    })
    fireEvent.click(screen.getByText("Save"))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(submitted(addCustomerAddress)).toMatchObject({
      first_name: "Ana",
      last_name: "Lee",
      address_1: "123 Main St",
      country_code: "ca",
      province: "BC",
      city: "Vancouver",
      company: "Cedar",
    })
  })

  it("keeps the edit draft through manual entry and a failed save", async () => {
    const close = vi.fn()
    vi.mocked(updateCustomerAddress).mockResolvedValue({
      success: false,
      error: "Try again",
    })
    render(<AddressForm region={region} close={close} address={address} />)
    fireEvent.click(screen.getByText("Fail loading"))
    const street = screen.getByTestId("address-1-input")
    expect(street).toHaveValue(address.address_1)
    fireEvent.change(street, { target: { value: "789 Main St" } })
    fireEvent.change(screen.getByTestId("country-select"), {
      target: { value: "us" },
    })
    fireEvent.click(screen.getByText("Save"))
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again")
    expect(updateCustomerAddress).toHaveBeenCalledWith(
      { addressId: "ca_1" },
      expect.any(FormData)
    )
    expect(street).toHaveValue("789 Main St")
    expect(screen.getByTestId("country-select")).toHaveValue("us")
    expect(close).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText("Save"))
    await waitFor(() => expect(updateCustomerAddress).toHaveBeenCalledTimes(2))
    expect(submitted(updateCustomerAddress, 1)).toMatchObject({
      address_1: "789 Main St",
      country_code: "us",
    })
  })

  it("keeps a saved country the region does not list", () => {
    render(
      <AddressForm
        region={region}
        close={vi.fn()}
        address={{ ...address, country_code: "gb" }}
      />
    )
    expect(screen.queryByText("automatic US,CA")).toBeNull()
    expect(screen.getByTestId("country-select")).toHaveValue("gb")
  })

  it("shows manual fields when the Stripe script is blocked", async () => {
    vi.mocked(stripeForRegion).mockReturnValue(Promise.resolve(null))
    render(<AddressForm region={region} close={vi.fn()} />)
    expect(await screen.findByTestId("address-1-input")).toBeRequired()
  })

  it("shows manual fields when the Address Element never becomes ready", async () => {
    vi.useFakeTimers()
    render(<AddressForm region={region} close={vi.fn()} />)
    expect(screen.queryByTestId("address-1-input")).toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(10000))
    expect(screen.getByTestId("address-1-input")).toBeRequired()
    vi.useRealTimers()
  })

  it("adds a default billing address from values kept on manual entry, and drops a cancelled draft", async () => {
    const customer = {
      addresses: [],
      phone: "6045550123",
    } as unknown as HttpTypes.StoreCustomer
    vi.mocked(addCustomerAddress).mockResolvedValue({
      success: true,
      error: null,
    })
    render(<ProfileBillingAddress customer={customer} regions={[region]} />)
    fireEvent.click(screen.getByText("Edit"))
    fireEvent.click(await screen.findByText("Cancel"))
    fireEvent.click(await screen.findByText("Edit"))
    fireEvent.click(screen.getByText("automatic US,CA"))
    fireEvent.click(screen.getByText("Enter address manually"))
    expect(screen.getByTestId("billing-address-1-input")).toHaveValue(
      "123 Main St"
    )

    fireEvent.click(screen.getByText("Cancel"))
    fireEvent.click(await screen.findByText("Edit"))
    expect(screen.queryByTestId("billing-address-1-input")).toBeNull()

    fireEvent.click(screen.getByText("automatic US,CA"))
    fireEvent.click(screen.getByText("Save changes"))
    await waitFor(() =>
      expect(addCustomerAddress).toHaveBeenCalledWith(
        { isDefaultBilling: true },
        expect.any(FormData)
      )
    )
    expect(submitted(addCustomerAddress)).toMatchObject({
      address_1: "123 Main St",
      phone: "6045550123",
    })
  })
})
