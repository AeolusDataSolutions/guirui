import assert from "node:assert/strict"
import { it } from "node:test"

import { validateApplication } from "../application-input.ts"

const fields = {
  first_name: "Sam",
  last_name: "Lee",
  email: "sam@example.com",
  phone: "555-0100",
  name: "Tea Shop",
  country: "us",
  business_type: "shop",
  address: "15 Main Street",
  city: "Seattle",
  state: "WA",
  zip: "98101",
  website_or_social: "https://example.com",
  expected_monthly_volume: "2 kg",
}
const fourMb = 4 * 1024 * 1024
const certificate = (size: number, type: string) =>
  new File([new Uint8Array(size)], "certificate", { type })

function errors(
  overrides: Record<string, FormDataEntryValue | FormDataEntryValue[] | null>
) {
  const result = validateApplication({ ...fields, ...overrides })
  assert.equal(result.ok, false)
  return result.errors
}

it("requires an RT program account for Canadian GST/HST", () => {
  assert.ok(
    errors({ country: "ca", ca_gst_hst_number: "123456789" }).ca_gst_hst_number
  )
  assert.equal(
    validateApplication({
      ...fields,
      country: "ca",
      ca_gst_hst_number: "123456789 RT 0001",
    }).ok,
    true
  )
})

it("accepts a hyphenated US EIN and a shop application without a certificate", () => {
  assert.equal(
    validateApplication({ ...fields, us_ein: "12-3456789" }).ok,
    true
  )
  assert.ok(errors({ us_ein: "12-3456" }).us_ein)
})

it("rejects unsupported countries and business types", () => {
  assert.ok(errors({ country: "fr" }).country)
  assert.ok(errors({ business_type: "restaurant" }).business_type)
})

it("requires only first_name and email; all other fields are optional", () => {
  for (const field of ["first_name", "email"] as const) {
    assert.ok(errors({ [field]: " " })[field], field)
  }
  const minimal = validateApplication({
    first_name: "Sam",
    email: "sam@example.com",
  })
  assert.equal(minimal.ok, true)
  if (minimal.ok) {
    assert.equal(minimal.value.first_name, "Sam")
    assert.equal(minimal.value.email, "sam@example.com")
    assert.equal(minimal.value.country, "us")
    assert.equal(minimal.value.business_type, undefined)
  }
})

it("accepts a 4 MB PDF and rejects a PDF one byte larger", () => {
  assert.equal(
    validateApplication({
      ...fields,
      resale_certificate: certificate(fourMb, "application/pdf"),
    }).ok,
    true
  )
  assert.ok(
    errors({
      resale_certificate: certificate(fourMb + 1, "application/pdf"),
    }).resale_certificate
  )
})

it("rejects GIF certificates and accepts PNG and JPEG", () => {
  assert.ok(
    errors({ resale_certificate: certificate(100, "image/gif") })
      .resale_certificate
  )
  for (const type of ["image/png", "image/jpeg"]) {
    assert.equal(
      validateApplication({
        ...fields,
        resale_certificate: certificate(100, type),
      }).ok,
      true
    )
  }
})

it("omits a certificate for an ineligible business", () => {
  const result = validateApplication({
    ...fields,
    business_type: "cafe",
    resale_certificate: certificate(100, "application/pdf"),
  })
  assert.equal(result.ok, true)
  assert.equal(result.value.resale_certificate, undefined)
})

it("ignores empty file placeholders from unselected browser file inputs", () => {
  for (const empty of [
    new File([], "", { type: "application/octet-stream" }),
    new File([], "undefined", { type: "application/octet-stream" }),
    new File([], "blob", { type: "application/octet-stream" }),
  ]) {
    const result = validateApplication({
      ...fields,
      resale_certificate: empty,
    })
    assert.equal(result.ok, true)
    if (result.ok) assert.equal(result.value.resale_certificate, undefined)
  }

  assert.equal(
    errors({
      resale_certificate: new File([], "empty.pdf", { type: "application/pdf" }),
    }).resale_certificate,
    "fileInvalid"
  )
})

it("accepts wholesale, white_label, or both inquiry_types and rejects invalid choices", () => {
  const both = validateApplication({
    ...fields,
    inquiry_types: ["wholesale", "white_label", "wholesale"],
  })
  assert.equal(both.ok, true)
  if (both.ok) {
    assert.deepEqual(both.value.inquiry_types, ["wholesale", "white_label"])
  }

  const single = validateApplication({
    ...fields,
    inquiry_types: "white_label",
  })
  assert.equal(single.ok, true)
  if (single.ok) {
    assert.deepEqual(single.value.inquiry_types, ["white_label"])
  }

  const none = validateApplication({
    ...fields,
    inquiry_types: [],
  })
  assert.equal(none.ok, true)
  if (none.ok) {
    assert.equal(none.value.inquiry_types, undefined)
  }

  assert.equal(
    errors({ inquiry_types: ["wholesale", "private_club"] }).inquiry_types,
    "inquiryTypes"
  )
})

const invited = { invited: true }

it("requires the business details on an invitation", () => {
  for (const field of ["name", "address", "city", "state", "zip"] as const) {
    const result = validateApplication({ ...fields, [field]: " " }, invited)
    assert.equal(result.ok, false, field)
    if (!result.ok) assert.deepEqual(result.errors, { [field]: "required" })
  }
  const noPhone = validateApplication(
    { ...fields, phone: "", company_phone: "" },
    invited
  )
  assert.equal(noPhone.ok, false)
  if (!noPhone.ok) {
    assert.deepEqual(noPhone.errors, { company_phone: "required" })
  }
})

it("counts either the contact or the business phone on an invitation", () => {
  assert.equal(validateApplication(fields, invited).ok, true)
  assert.equal(
    validateApplication(
      { ...fields, phone: "", company_phone: "555-0101" },
      invited
    ).ok,
    true
  )
})

it("keeps the business details optional without an invitation", () => {
  const result = validateApplication(
    { first_name: "Sam", email: "sam@example.com" },
    { invited: false }
  )
  assert.equal(result.ok, true)
})
