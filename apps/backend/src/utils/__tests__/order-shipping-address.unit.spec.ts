import {
  buildCustomerAddressFromOrder,
  isSameShippingAddress,
} from "../order-shipping-address"

const baseAddress = {
  first_name: "Ada",
  last_name: "Lovelace",
  company: "Analytical Cafe",
  address_1: "123 Tea St",
  address_2: "Suite 200",
  city: "Portland",
  province: "OR",
  postal_code: "97201",
  country_code: "us",
  phone: "503-555-0100",
}

describe("buildCustomerAddressFromOrder", () => {
  it("builds a default shipping address when the customer has no saved default", () => {
    const dto = buildCustomerAddressFromOrder({
      customerId: "cus_1",
      shippingAddress: {
        ...baseAddress,
        first_name: " Ada ",
        country_code: "US",
      },
      existingAddresses: [],
    })

    expect(dto).toEqual({
      customer_id: "cus_1",
      first_name: "Ada",
      last_name: "Lovelace",
      company: "Analytical Cafe",
      address_1: "123 Tea St",
      address_2: "Suite 200",
      city: "Portland",
      province: "OR",
      postal_code: "97201",
      country_code: "us",
      phone: "503-555-0100",
      is_default_shipping: true,
      metadata: { source: "checkout_order" },
    })
  })

  it("sets is_default_shipping to false when another address is already default", () => {
    const dto = buildCustomerAddressFromOrder({
      customerId: "cus_1",
      shippingAddress: baseAddress,
      existingAddresses: [
        {
          ...baseAddress,
          address_1: "999 Other Ave",
          is_default_shipping: true,
        },
      ],
    })

    expect(dto?.is_default_shipping).toBe(false)
  })

  it("returns null when an existing address matches ignoring case, whitespace, null/empty, and phone", () => {
    const dto = buildCustomerAddressFromOrder({
      customerId: "cus_1",
      shippingAddress: {
        ...baseAddress,
        address_2: "",
        phone: "(503) 555-0100",
      },
      existingAddresses: [
        {
          first_name: "ada ",
          last_name: "LOVELACE",
          company: "analytical cafe",
          address_1: "123 tea st",
          address_2: null,
          city: "PORTLAND",
          province: "or",
          postal_code: " 97201 ",
          country_code: "US",
          phone: "5035550100",
          is_default_shipping: true,
        },
      ],
    })

    expect(dto).toBeNull()
  })

  it("returns a new DTO when street, unit, recipient, or company differs", () => {
    expect(
      buildCustomerAddressFromOrder({
        customerId: "cus_1",
        shippingAddress: { ...baseAddress, address_2: "Suite 300" },
        existingAddresses: [baseAddress],
      }),
    ).not.toBeNull()

    expect(
      isSameShippingAddress(baseAddress, { ...baseAddress, first_name: "Grace" }),
    ).toBe(false)
  })

  it("returns null when customerId or address_1 is missing or blank", () => {
    expect(
      buildCustomerAddressFromOrder({
        customerId: "   ",
        shippingAddress: baseAddress,
        existingAddresses: [],
      }),
    ).toBeNull()

    expect(
      buildCustomerAddressFromOrder({
        customerId: "cus_1",
        shippingAddress: { ...baseAddress, address_1: "  " },
        existingAddresses: [],
      }),
    ).toBeNull()
  })
})
