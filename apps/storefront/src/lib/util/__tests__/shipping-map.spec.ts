import { describe, expect, it } from "vitest"
import {
  buildShippingMapUrls,
  formatShippingAddressQuery,
} from "../shipping-map"

describe("formatShippingAddressQuery", () => {
  it("formats street, city, province, postal code, and country without PII", () => {
    expect(
      formatShippingAddressQuery({
        address_1: "1209 Mountain Road Place Northeast",
        city: "Albuquerque",
        province: "NM",
        postal_code: "87110",
        country_code: "us",
      })
    ).toBe("1209 Mountain Road Place Northeast, Albuquerque, NM, 87110, US")
  })

  it("returns null when both address_1 and city are missing", () => {
    expect(formatShippingAddressQuery(null)).toBeNull()
    expect(
      formatShippingAddressQuery({
        address_1: "",
        city: "  ",
        postal_code: "87110",
        country_code: "us",
      })
    ).toBeNull()
  })
})

describe("buildShippingMapUrls", () => {
  it("builds embed and external Google Maps URLs", () => {
    const urls = buildShippingMapUrls({
      address_1: "100 Main St",
      city: "Vancouver",
      province: "BC",
      postal_code: "V6B 1A1",
      country_code: "ca",
    })

    expect(urls).toEqual({
      query: "100 Main St, Vancouver, BC, V6B 1A1, CA",
      embedUrl:
        "https://www.google.com/maps?q=100%20Main%20St%2C%20Vancouver%2C%20BC%2C%20V6B%201A1%2C%20CA&z=15&output=embed",
      externalUrl:
        "https://www.google.com/maps/search/?api=1&query=100%20Main%20St%2C%20Vancouver%2C%20BC%2C%20V6B%201A1%2C%20CA",
    })
  })
})
