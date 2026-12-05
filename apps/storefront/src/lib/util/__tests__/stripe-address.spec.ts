import { describe, expect, it } from "vitest"
import {
  allowedCountriesForRegion,
  isAddressFieldsComplete,
  mapStripeAddressToMedusa,
  splitFullName,
  toStripeAddressDefaults,
} from "../stripe-address"

describe("allowedCountriesForRegion", () => {
  it("extracts uppercased country codes and falls back to US and CA", () => {
    expect(
      allowedCountriesForRegion({
        countries: [{ iso_2: "ca" }, { iso_2: "CA" }, { iso_2: "us" }],
      })
    ).toEqual(["CA", "US"])

    expect(allowedCountriesForRegion(null)).toEqual(["US", "CA"])
    expect(allowedCountriesForRegion({ countries: [] })).toEqual(["US", "CA"])
  })
})

describe("splitFullName", () => {
  it("splits full names and handles single or empty names", () => {
    expect(splitFullName("Aya Tan")).toEqual({
      firstName: "Aya",
      lastName: "Tan",
    })
    expect(splitFullName("  Mei  Lin Chen ")).toEqual({
      firstName: "Mei",
      lastName: "Lin Chen",
    })
    expect(splitFullName("Madonna")).toEqual({
      firstName: "Madonna",
      lastName: "",
    })
    expect(splitFullName("")).toEqual({ firstName: "", lastName: "" })
  })
})

describe("mapStripeAddressToMedusa", () => {
  it("maps split names, line2, and lowercased country code", () => {
    expect(
      mapStripeAddressToMedusa({
        name: "Aya Tan",
        firstName: "Aya",
        lastName: "Tan",
        address: {
          line1: "100 Main St",
          line2: "Apt 4B",
          city: "Vancouver",
          state: "BC",
          postal_code: "V6B 1A1",
          country: "CA",
        },
      })
    ).toEqual({
      first_name: "Aya",
      last_name: "Tan",
      address_1: "100 Main St",
      address_2: "Apt 4B",
      city: "Vancouver",
      province: "BC",
      postal_code: "V6B 1A1",
      country_code: "ca",
    })
  })

  it("falls back to splitting full name when Stripe Link omits split fields", () => {
    const mapped = mapStripeAddressToMedusa({
      name: "Lee Park",
      address: {
        line1: "500 Market St",
        line2: null,
        city: "San Francisco",
        state: "CA",
        postal_code: "94105",
        country: "US",
      },
    })

    expect(mapped.first_name).toBe("Lee")
    expect(mapped.last_name).toBe("Park")
    expect(mapped.address_2).toBe("")
    expect(mapped.country_code).toBe("us")
  })
})

describe("toStripeAddressDefaults", () => {
  it("builds Stripe defaultValues with an allowed region country fallback", () => {
    expect(
      toStripeAddressDefaults(
        {
          first_name: "Aya",
          last_name: "Tan",
          address_1: "100 Main St",
          address_2: "Unit 2",
          city: "Vancouver",
          province: "BC",
          postal_code: "V6B 1A1",
          country_code: "ca",
        },
        ["CA"]
      )
    ).toEqual({
      firstName: "Aya",
      lastName: "Tan",
      address: {
        line1: "100 Main St",
        line2: "Unit 2",
        city: "Vancouver",
        state: "BC",
        postal_code: "V6B 1A1",
        country: "CA",
      },
    })

    expect(toStripeAddressDefaults({}, ["CA"])).toEqual({
      firstName: undefined,
      lastName: undefined,
      address: {
        line1: undefined,
        line2: undefined,
        city: undefined,
        state: undefined,
        postal_code: undefined,
        country: "CA",
      },
    })
  })
})

describe("isAddressFieldsComplete", () => {
  it("requires core shipping/billing fields and allows optional address_2/province", () => {
    expect(
      isAddressFieldsComplete({
        first_name: "Aya",
        last_name: "Tan",
        address_1: "100 Main St",
        city: "Vancouver",
        postal_code: "V6B 1A1",
        country_code: "ca",
      })
    ).toBe(true)

    expect(
      isAddressFieldsComplete({
        first_name: "Aya",
        last_name: "",
        address_1: "100 Main St",
        city: "Vancouver",
        postal_code: "V6B 1A1",
        country_code: "ca",
      })
    ).toBe(false)
  })
})
