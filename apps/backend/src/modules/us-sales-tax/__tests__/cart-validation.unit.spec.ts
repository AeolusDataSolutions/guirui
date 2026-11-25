import { INVALID_US_ZIP_MESSAGE, usShippingAddressProblem } from "../cart-validation"

const address = {
  country_code: "us",
  province: "CA",
  address_1: "1 Market St",
  city: "San Francisco",
  postal_code: "94105",
}

describe("usShippingAddressProblem", () => {
  it("accepts a US address with a 5-digit ZIP or ZIP+4", () => {
    expect(usShippingAddressProblem(address)).toBeNull()
    expect(usShippingAddressProblem({ ...address, postal_code: "94105-1234" })).toBeNull()
  })

  it("accepts a US address with no state, because Stripe derives it from the ZIP", () => {
    expect(usShippingAddressProblem({ ...address, province: undefined })).toBeNull()
  })

  it("reports a missing, blank or malformed US ZIP", () => {
    for (const postal_code of [undefined, null, "", " ", "  ", "9410", "941055", "abcde", "94105-1"]) {
      expect(usShippingAddressProblem({ ...address, postal_code })).toBe(INVALID_US_ZIP_MESSAGE)
    }
  })

  it("reports address text that is too long to send to Stripe", () => {
    expect(usShippingAddressProblem({ ...address, city: "x".repeat(101) })).toBe(
      INVALID_US_ZIP_MESSAGE
    )
  })

  it("recognises the US country code in any case", () => {
    expect(usShippingAddressProblem({ ...address, country_code: "US", postal_code: " " })).toBe(
      INVALID_US_ZIP_MESSAGE
    )
  })

  it("ignores non-US addresses, whatever the postal code", () => {
    expect(usShippingAddressProblem({ ...address, country_code: "ca", postal_code: "" })).toBeNull()
    expect(usShippingAddressProblem({ ...address, country_code: undefined, postal_code: "" })).toBeNull()
  })

  it("ignores a cart with no shipping address", () => {
    expect(usShippingAddressProblem(null)).toBeNull()
    expect(usShippingAddressProblem(undefined)).toBeNull()
  })

  it("explains the problem in customer terms", () => {
    expect(INVALID_US_ZIP_MESSAGE).toBe(
      "Please enter a valid 5-digit US ZIP code so we can calculate sales tax."
    )
  })
})
