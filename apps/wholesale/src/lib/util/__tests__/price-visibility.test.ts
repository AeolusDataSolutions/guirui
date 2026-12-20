import assert from "node:assert/strict"
import { it } from "node:test"

import { companyAccess } from "../company-status.ts"
import { isOrderable, priceView } from "../price-visibility.ts"

const variant = (calculated_amount: number, original_amount: number) => ({
  calculated_price: { calculated_amount, original_amount },
})
const customerWith = (status?: string) => ({
  employee: { company: { status } },
})

it("shows an approved account its wholesale price", () => {
  assert.equal(companyAccess(customerWith("approved")), "approved")
  assert.deepEqual(priceView("approved", variant(73.17, 100)), {
    kind: "wholesale",
    price: 73.17,
  })
})

it("never shows an approved account the retail price as its own", () => {
  for (const item of [variant(100, 100), { calculated_price: null }, {}]) {
    assert.deepEqual(priceView("approved", item), { kind: "on_request" })
    assert.equal(isOrderable(item), false)
  }
  assert.equal(isOrderable(variant(73.17, 100)), true)
})

it("shows nobody else an amount", () => {
  const expected = {
    anonymous: "sign_in",
    no_company: "apply",
    pending: "under_review",
    rejected: "inactive",
    suspended: "inactive",
  } as const

  for (const [access, kind] of Object.entries(expected)) {
    assert.deepEqual(
      priceView(access as keyof typeof expected, variant(73.17, 100)),
      { kind }
    )
  }
})

it("treats unknown and missing company statuses as pending", () => {
  assert.equal(
    companyAccess({ employee: { company_id: "company" } }),
    "pending"
  )
  for (const status of ["weird", undefined]) {
    assert.equal(companyAccess(customerWith(status)), "pending")
  }
})

it("distinguishes a signed-in retail customer", () => {
  assert.equal(companyAccess(null), "anonymous")
  assert.equal(companyAccess({ employee: { company: null } }), "no_company")
})

it("calls a product that costs nothing free, to approved accounts only", () => {
  assert.deepEqual(priceView("approved", variant(0, 0)), { kind: "free" })
  assert.equal(isOrderable(variant(0, 0)), true)
  assert.deepEqual(priceView("pending", variant(0, 0)), {
    kind: "under_review",
  })
})

it("shows a wholesale price list entry even when it matches the base price", () => {
  const fromList = {
    calculated_price: {
      calculated_amount: 59,
      original_amount: 59,
      calculated_price: { price_list_id: "plist_wholesale" },
    },
  }
  assert.deepEqual(priceView("approved", fromList), {
    kind: "wholesale",
    price: 59,
  })
  assert.equal(isOrderable(fromList), true)
  assert.deepEqual(priceView("pending", fromList), { kind: "under_review" })
})
