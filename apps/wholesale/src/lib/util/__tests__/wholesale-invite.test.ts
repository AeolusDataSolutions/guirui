import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { it } from "node:test"

import { resolveInviteState } from "../wholesale-invite.ts"

const valid = { status: "valid", email: "buyer@example.com" } as const

it("has no invitation state without a lookup", () => {
  assert.deepEqual(resolveInviteState(null), { status: "none" })
})

it("invites a visitor who is not signed in", () => {
  assert.deepEqual(resolveInviteState(valid), {
    status: "invited",
    email: "buyer@example.com",
  })
})

it("matches the signed-in email ignoring case and spaces", () => {
  assert.equal(
    resolveInviteState(valid, "  Buyer@Example.COM ").status,
    "invited"
  )
})

it("flags a link for another email", () => {
  assert.deepEqual(resolveInviteState(valid, "other@example.com"), {
    status: "otherEmail",
  })
})

it("passes expired and invalid lookups through", () => {
  for (const status of ["expired", "invalid"] as const) {
    assert.deepEqual(resolveInviteState({ status }, "other@example.com"), {
      status,
    })
  }
})

it("has the invitation copy in every locale", () => {
  const keys = [
    "inviteTitle",
    "inviteNotice",
    "inviteRequired",
    "inviteExpired",
    "inviteInvalid",
    "inviteOtherEmail",
    "signInFirstInvited",
    "requiredMark",
    "businessPhoneHelp",
  ]
  for (const locale of ["en-US", "en-CA", "fr-CA"]) {
    const { Application } = JSON.parse(
      readFileSync(
        new URL(`../../../../messages/${locale}.json`, import.meta.url),
        "utf8"
      )
    )
    for (const key of keys) {
      assert.ok(Application?.[key]?.trim(), `${locale} Application.${key}`)
    }
    assert.ok(Application.fields.company_phone_invited, locale)
  }
})
