import assert from "node:assert/strict"
import { it } from "node:test"

import { companyAccess } from "../company-status.ts"
import { priceView } from "../price-visibility.ts"

const variant = (calculated_amount: number, original_amount: number) => ({
  calculated_price: { calculated_amount, original_amount },
})
const customerWith = (status?: string) => ({
  employee: { company: { status } },
})

it("shows MSRP and a sign-in prompt to anonymous visitors", () => {
  assert.deepEqual(priceView("anonymous", variant(100, 100)), {
    kind: "msrp_only",
    msrp: 100,
    cta: "sign_in",
  })
  assert.deepEqual(priceView("anonymous", variant(73.17, 100)), {
    kind: "msrp_only",
    msrp: 100,
    cta: "sign_in",
  })
})

it("says the application is under review while pending", () => {
  assert.deepEqual(priceView("pending", variant(100, 100)), {
    kind: "under_review",
  })
})

it("marks rejected and suspended accounts inactive and shows no price", () => {
  for (const status of ["rejected", "suspended"] as const) {
    assert.equal(companyAccess(customerWith(status)), status)
    assert.deepEqual(priceView(status, variant(73.17, 100)), {
      kind: "inactive",
    })
  }
})

it("shows the wholesale price next to MSRP for an approved account", () => {
  assert.equal(companyAccess(customerWith("approved")), "approved")
  assert.deepEqual(priceView("approved", variant(73.17, 100)), {
    kind: "wholesale",
    price: 73.17,
    msrp: 100,
  })
})

it("falls back to MSRP only when an approved account has no wholesale price yet", () => {
  assert.deepEqual(priceView("approved", variant(100, 100)), {
    kind: "msrp_only",
    msrp: 100,
    cta: "sign_in",
  })
})

it("treats unknown and missing company statuses as pending", () => {
  assert.equal(
    companyAccess({ employee: { company_id: "company" } }),
    "pending"
  )
  for (const status of ["weird", undefined]) {
    const access = companyAccess(customerWith(status))
    assert.equal(access, "pending")
    assert.deepEqual(priceView(access, variant(73.17, 100)), {
      kind: "under_review",
    })
  }
})

it("distinguishes a signed-in retail customer and keeps wholesale prices hidden", () => {
  assert.equal(companyAccess(null), "anonymous")
  assert.equal(companyAccess({ employee: { company: null } }), "no_company")
  assert.deepEqual(priceView("no_company", variant(73.17, 100)), {
    kind: "msrp_only",
    msrp: 100,
    cta: "sign_in",
  })
})
