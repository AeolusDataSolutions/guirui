import assert from "node:assert/strict"
import { test } from "node:test"
import {
  applicationAddressDefaults,
  mapStripeAddressToApplication,
} from "../application-address.ts"
import { validateApplication } from "../application-input.ts"

const event = (value: Record<string, unknown>) =>
  value as Parameters<typeof mapStripeAddressToApplication>[0]

test("maps a US suggestion to application fields", () => {
  assert.deepEqual(
    mapStripeAddressToApplication(
      event({
        name: " Blue Door Cafe ",
        address: {
          line1: "123 Main St",
          line2: "Suite 4",
          city: "Portland",
          state: "OR",
          postal_code: "97201",
          country: "US",
        },
      })
    ),
    {
      name: "Blue Door Cafe",
      address: "123 Main St, Suite 4",
      city: "Portland",
      state: "OR",
      zip: "97201",
      country: "us",
    }
  )
})

test("maps a Canadian suggestion and keeps the 2-letter province", () => {
  const mapped = mapStripeAddressToApplication(
    event({
      name: "Maple Tea",
      address: {
        line1: "1 Robson St",
        line2: null,
        city: "Vancouver",
        state: "bc",
        postal_code: "V6B 1A1",
        country: "CA",
      },
    })
  )
  assert.equal(mapped.state, "BC")
  assert.equal(mapped.country, "ca")
  assert.equal(mapped.address, "1 Robson St")
  assert.equal(mapped.zip, "V6B 1A1")
})

test("missing components become empty strings and unsupported country is blank", () => {
  assert.deepEqual(
    mapStripeAddressToApplication(
      event({ address: { country: "GB", line1: "10 Downing St" } })
    ),
    {
      name: "",
      address: "10 Downing St",
      city: "",
      state: "",
      zip: "",
      country: "",
    }
  )
})

test("defaults restrict to the selected country", () => {
  const defaults = applicationAddressDefaults({ country: "ca", name: "Maple" })
  assert.equal(defaults?.address?.country, "CA")
  assert.equal(defaults?.name, "Maple")
  assert.equal(
    applicationAddressDefaults({ country: "zz" })?.address?.country,
    "US"
  )
})

test("a plain (no-autocomplete) submission still validates", () => {
  const result = validateApplication({
    first_name: "Aya",
    email: "aya@example.com",
    country: "us",
    name: "Blue Door",
    address: "123 Main St",
    city: "Portland",
    state: "OR",
    zip: "97201",
  })
  assert.equal(result.ok, true)
})

test("manual US and CA drafts survive an autocomplete round trip", () => {
  for (const country of ["us", "ca"]) {
    const draft = {
      country,
      name: "Tea Room",
      address: "1 Main Street, Suite 8",
      city: country === "us" ? "Seattle" : "Vancouver",
      state: country === "us" ? "WA" : "BC",
      zip: country === "us" ? "98101" : "V6B 1A1",
    }
    const defaults = applicationAddressDefaults(draft)
    assert.ok(defaults)
    assert.deepEqual(mapStripeAddressToApplication(event(defaults)), draft)
  }
})
