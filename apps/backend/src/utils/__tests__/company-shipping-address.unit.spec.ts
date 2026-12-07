import { buildCompanyShippingAddress } from "../company-shipping-address"

describe("buildCompanyShippingAddress", () => {
  it("returns null when the company has no street address", () => {
    expect(
      buildCompanyShippingAddress({
        customerId: "cus_1",
        customer: { first_name: "Sam", last_name: "Lee", phone: "555-0100" },
        company: { name: "Tea Bar", address: "   ", country: "us" },
      }),
    ).toBeNull()
  })

  it("builds a default shipping address using company fields and phone fallback", () => {
    expect(
      buildCompanyShippingAddress({
        customerId: "cus_1",
        customer: { first_name: "Sam", last_name: "Lee", phone: "555-0100" },
        company: {
          name: "Tea Bar",
          address: "15 Main St",
          city: "Vancouver",
          state: "BC",
          zip: "V6B 1A1",
          country: "CA",
          phone: null,
        },
      }),
    ).toEqual({
      customer_id: "cus_1",
      first_name: "Sam",
      last_name: "Lee",
      company: "Tea Bar",
      address_1: "15 Main St",
      city: "Vancouver",
      province: "BC",
      postal_code: "V6B 1A1",
      country_code: "ca",
      phone: "555-0100",
      is_default_shipping: true,
      metadata: { source: "company_application" },
    })
  })

  it("prefers company phone over customer phone and defaults country to us", () => {
    const result = buildCompanyShippingAddress({
      customerId: "cus_2",
      customer: { first_name: "Alex", phone: "555-0100" },
      company: {
        address: "900 Pine St",
        phone: "555-0299",
      },
    })

    expect(result?.phone).toBe("555-0299")
    expect(result?.country_code).toBe("us")
    expect(result?.is_default_shipping).toBe(true)
  })
})
