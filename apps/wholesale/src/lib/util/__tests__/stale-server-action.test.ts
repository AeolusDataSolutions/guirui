import assert from "node:assert/strict"
import { test } from "node:test"
import {
  checkoutErrorMessage,
  isStaleServerActionError,
  SESSION_EXPIRED_MESSAGE,
} from "../stale-server-action.ts"

const NEXT_15 = new Error(
  'Server Action "700c93abcdef0123456789f9f8" was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action'
)

test("matches the Next 15 stale action message", () => {
  assert.equal(isStaleServerActionError(NEXT_15), true)
})

test("matches the older stale action phrasing", () => {
  assert.equal(
    isStaleServerActionError(new Error("Failed to find Server Action abc")),
    true
  )
})

test("ignores ordinary errors and non-errors", () => {
  assert.equal(isStaleServerActionError(new Error("Card declined")), false)
  assert.equal(isStaleServerActionError("Failed to find Server Action"), false)
  assert.equal(isStaleServerActionError(null), false)
})

test("checkoutErrorMessage maps stale actions to the session expired text", () => {
  assert.equal(checkoutErrorMessage(NEXT_15, "fallback"), SESSION_EXPIRED_MESSAGE)
  assert.equal(
    SESSION_EXPIRED_MESSAGE,
    "Your session has expired. Refresh the page to continue."
  )
})

test("checkoutErrorMessage passes through normal errors and falls back", () => {
  assert.equal(
    checkoutErrorMessage(new Error("Card declined"), "fallback"),
    "Card declined"
  )
  assert.equal(checkoutErrorMessage("boom", "fallback"), "fallback")
})
