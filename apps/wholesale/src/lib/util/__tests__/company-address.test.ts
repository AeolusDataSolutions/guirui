import assert from "node:assert/strict"
import { it } from "node:test"

import {
  buildCustomerAddressFromCompany,
  shouldSeedCompanyAddress,
} from "../company-address.ts"

const customer = {
  first_name: "Sam",
  last_name: "Lee",
  phone: "555-0100",
  addresses: [],
  metadata: {},
}

const company = {
  name: "Tea Shop",
  address: "15 Main Street",
  city: "Seattle",
  state: "WA",
  zip: "98101",
  country: "US",
  phone: null,
}

it("builds a default shipping address from a company address", () => {
  assert.deepEqual(buildCustomerAddressFromCompany(customer, company), {
    first_name: "Sam",
    last_name: "Lee",
    company: "Tea Shop",
    address_1: "15 Main Street",
    address_2: "",
    city: "Seattle",
    province: "WA",
    postal_code: "98101",
    country_code: "us",
    phone: "555-0100",
    is_default_shipping: true,
    metadata: { source: "company_application" },
  })
})

it("returns null when the company has no street address", () => {
  assert.equal(
    buildCustomerAddressFromCompany(customer, { ...company, address: " " }),
    null
  )
})

it("seeds only when the customer has no addresses, is not yet seeded, and has a company address", () => {
  assert.equal(shouldSeedCompanyAddress(customer, company), true)
  assert.equal(
    shouldSeedCompanyAddress(
      { ...customer, addresses: [{ id: "addr_1" }] as never[] },
      company
    ),
    false
  )
  assert.equal(
    shouldSeedCompanyAddress(
      { ...customer, metadata: { company_address_seeded: true } },
      company
    ),
    false
  )
  assert.equal(
    shouldSeedCompanyAddress(customer, { ...company, address: null }),
    false
  )
})
