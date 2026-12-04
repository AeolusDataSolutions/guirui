import assert from "node:assert/strict"
import { test } from "node:test"
import {
  normalizeRefCode,
  REF_COOKIE,
  REF_MAX_AGE_SECONDS,
  splitReferral,
} from "../referral.ts"

test("constants", () => {
  assert.equal(REF_COOKIE, "_guirui_ref")
  assert.equal(REF_MAX_AGE_SECONDS, 2592000)
})

test("normalizes case and surrounding space", () => {
  assert.equal(normalizeRefCode("  meiqi15 "), "MEIQI15")
  assert.equal(normalizeRefCode("A-b_9"), "A-B_9")
})

test("rejects empty, short, long and odd codes", () => {
  for (const raw of [null, undefined, "", "  ", "ab", "-abc", "_abc", "a b c", "ab!c", "x".repeat(33), "é1234"]) {
    assert.equal(normalizeRefCode(raw), null, String(raw))
  }
  assert.equal(normalizeRefCode("x".repeat(32)), "X".repeat(32))
  assert.equal(normalizeRefCode("abc"), "ABC")
})

test("splitReferral removes ref and keeps other params", () => {
  const out = splitReferral(new URLSearchParams("ref=test15&x=1&y=a%20b"))
  assert.deepEqual(out, { present: true, code: "TEST15", search: "?x=1&y=a+b" })
})

test("splitReferral with only ref leaves an empty query", () => {
  assert.deepEqual(splitReferral(new URLSearchParams("ref=meiqi15")), {
    present: true,
    code: "MEIQI15",
    search: "",
  })
})

test("splitReferral strips an invalid ref without a code", () => {
  assert.deepEqual(splitReferral(new URLSearchParams("ref=ab&x=1")), {
    present: true,
    code: null,
    search: "?x=1",
  })
})

test("splitReferral: last ref wins, absent ref is not present", () => {
  assert.equal(splitReferral(new URLSearchParams("ref=aaa1&ref=bbb2")).code, "BBB2")
  assert.deepEqual(splitReferral(new URLSearchParams("x=1")), {
    present: false,
    code: null,
    search: "?x=1",
  })
})
