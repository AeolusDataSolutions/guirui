import { describe, expect, it } from "vitest"
import {
  checkoutErrorMessage,
  isStaleServerActionError,
  SESSION_EXPIRED_MESSAGE,
} from "./stale-server-action"

const NEXT_15 = new Error(
  'Server Action "700c93abcdef0123456789f9f8" was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action'
)

describe("isStaleServerActionError", () => {
  it("matches the Next 15 message", () => {
    expect(isStaleServerActionError(NEXT_15)).toBe(true)
  })

  it("matches the older phrasing", () => {
    expect(
      isStaleServerActionError(new Error("Failed to find Server Action abc"))
    ).toBe(true)
  })

  it("ignores ordinary errors and non-errors", () => {
    expect(isStaleServerActionError(new Error("Card declined"))).toBe(false)
    expect(isStaleServerActionError("Failed to find Server Action")).toBe(false)
    expect(isStaleServerActionError(null)).toBe(false)
  })
})

describe("checkoutErrorMessage", () => {
  it("returns the session expired text for stale actions", () => {
    expect(checkoutErrorMessage(NEXT_15, "fallback")).toBe(
      SESSION_EXPIRED_MESSAGE
    )
    expect(SESSION_EXPIRED_MESSAGE).toBe(
      "Your session has expired. Refresh the page to continue."
    )
  })

  it("returns the message of a normal error", () => {
    expect(checkoutErrorMessage(new Error("Card declined"), "fallback")).toBe(
      "Card declined"
    )
  })

  it("returns the fallback for non-errors", () => {
    expect(checkoutErrorMessage("boom", "fallback")).toBe("fallback")
  })
})
