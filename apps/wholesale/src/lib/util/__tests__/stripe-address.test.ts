import assert from "node:assert/strict"
import { test } from "node:test"
import {
  allowedCountriesForRegion,
  isAddressFieldsComplete,
  mapStripeAddressToMedusa,
  splitFullName,
  toStripeAddressDefaults,
} from "../stripe-address.ts"

test("allowedCountriesForRegion extracts uppercased country codes with US/CA fallback", () => {
  assert.deepEqual(
    allowedCountriesForRegion({
      countries: [{ iso_2: "ca" }, { iso_2: "CA" }, { iso_2: "us" }],
    }),
    ["CA", "US"]
  )
  assert.deepEqual(allowedCountriesForRegion(null), ["US", "CA"])
})

test("splitFullName splits full name and handles single word", () => {
  assert.deepEqual(splitFullName("Aya Tan"), {
    firstName: "Aya",
    lastName: "Tan",
  })
  assert.deepEqual(splitFullName("Aya"), {
    firstName: "Aya",
    lastName: "",
  })
})

test("mapStripeAddressToMedusa maps line2, split/full name, and country_code", () => {
  assert.deepEqual(
    mapStripeAddressToMedusa({
      name: "Lee Park",
      address: {
        line1: "100 Main St",
        line2: "Suite 200",
        city: "Vancouver",
        state: "BC",
        postal_code: "V6B 1A1",
        country: "CA",
      },
    }),
    {
      first_name: "Lee",
      last_name: "Park",
      address_1: "100 Main St",
      address_2: "Suite 200",
      city: "Vancouver",
      province: "BC",
      postal_code: "V6B 1A1",
      country_code: "ca",
    }
  )
})

test("toStripeAddressDefaults and isAddressFieldsComplete handle defaults and validation", () => {
  assert.deepEqual(toStripeAddressDefaults({}, ["CA"]), {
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

  assert.equal(
    isAddressFieldsComplete({
      first_name: "Aya",
      last_name: "Tan",
      address_1: "100 Main St",
      city: "Vancouver",
      postal_code: "V6B 1A1",
      country_code: "ca",
    }),
    true
  )
  assert.equal(
    isAddressFieldsComplete({
      first_name: "Aya",
      last_name: "Tan",
      address_1: "",
      city: "Vancouver",
      postal_code: "V6B 1A1",
      country_code: "ca",
    }),
    false
  )
})
