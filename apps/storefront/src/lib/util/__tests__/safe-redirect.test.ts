import assert from "node:assert/strict"
import { test } from "node:test"
import {
  isSafeLocalRedirectPath,
  safeLocalRedirectPath,
} from "../safe-redirect.ts"

test("accepts localized paths with a search string and a hash", () => {
  const destination = "/ca/account/subscriptions/sub_123?tab=orders#renewal"
  assert.equal(isSafeLocalRedirectPath(destination), true)
  assert.equal(safeLocalRedirectPath(destination, "/"), destination)
})

test("accepts the storefront root and plain account paths", () => {
  for (const path of ["/", "/us/account", "/us/account/subscriptions"]) {
    assert.equal(isSafeLocalRedirectPath(path), true)
  }
})

test("rejects external URLs, schemes and protocol-relative paths", () => {
  for (const value of [
    "https://evil.example/account",
    "http://evil.example",
    "javascript:alert(1)",
    "mailto:hello@evil.example",
    "data:text/html,hello",
    "//evil.example/account",
    "///evil.example/account",
  ]) {
    assert.equal(isSafeLocalRedirectPath(value), false)
    assert.equal(safeLocalRedirectPath(value, "/us/account"), "/us/account")
  }
})

test("rejects backslashes that could turn into an external host", () => {
  for (const value of [
    "/\\evil.example",
    "\\\\evil.example",
    "/us\\account",
    "/us/account\\",
  ]) {
    assert.equal(isSafeLocalRedirectPath(value), false)
    assert.equal(safeLocalRedirectPath(value, "/us/account"), "/us/account")
  }
})

test("rejects paths with control characters", () => {
  for (const value of ["/us/account\nLocation: https://evil.example", "/us/\taccount", "/us/\u0000account", "/us/\u007faccount"]) {
    assert.equal(isSafeLocalRedirectPath(value), false)
    assert.equal(safeLocalRedirectPath(value, "/"), "/")
  }
})

test("rejects missing and non-string values", () => {
  for (const value of [undefined, null, 42, {}, []]) {
    assert.equal(isSafeLocalRedirectPath(value), false)
    assert.equal(safeLocalRedirectPath(value, "/us/account"), "/us/account")
  }
})

test("falls back to a local root when the fallback itself is unsafe", () => {
  assert.equal(safeLocalRedirectPath("https://evil.example", "//evil.example"), "/")
  assert.equal(safeLocalRedirectPath("https://evil.example", "javascript:alert(1)"), "/")
  assert.equal(safeLocalRedirectPath("https://evil.example", "/us/account"), "/us/account")
})

test("falls back to the storefront root by default", () => {
  assert.equal(safeLocalRedirectPath("https://evil.example"), "/")
})
