import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  decodeAttribution,
  encodeAttribution,
  extractExternalReferrerHost,
  extractTouchFromRequest,
  flattenAttributionProperties,
  mergeAttribution,
  redactSensitivePath,
  sanitizeUrlForAnalytics,
} from "../attribution.ts"

describe("attribution utility (storefront)", () => {
  it("redacts signed capability tokens from paths and query params", () => {
    assert.equal(
      redactSensitivePath("/us/ambassadors/join/tok_secret_123"),
      "/us/ambassadors/join/[redacted]"
    )
    assert.equal(
      redactSensitivePath("/ca/ambassadors/status/magic_abc"),
      "/ca/ambassadors/status/[redacted]"
    )
    assert.equal(
      redactSensitivePath("/us/order/help/help_999"),
      "/us/order/help/[redacted]"
    )
    assert.equal(
      redactSensitivePath("/us/review/rev_123"),
      "/us/review/[redacted]"
    )
    assert.equal(
      redactSensitivePath("/us/order/ord_1/transfer/tr_abc/accept"),
      "/us/order/ord_1/transfer/[redacted]/accept"
    )
    assert.equal(
      sanitizeUrlForAnalytics(
        "https://guiruimatcha.com/us/ambassadors/status/secret?token=abc&utm_source=ig"
      ),
      "https://guiruimatcha.com/us/ambassadors/status/[redacted]?utm_source=ig"
    )
  })

  it("ignores self-referrers and extracts external referrer hosts", () => {
    assert.equal(
      extractExternalReferrerHost("https://guiruimatcha.com/us", "guiruimatcha.com"),
      undefined
    )
    assert.equal(
      extractExternalReferrerHost(
        "https://wholesale.guiruimatcha.com/us",
        "guiruimatcha.com"
      ),
      undefined
    )
    assert.equal(
      extractExternalReferrerHost("https://www.google.com/search?q=matcha", "guiruimatcha.com"),
      "www.google.com"
    )
  })

  it("preserves first_touch and updates last_touch only when a new signal arrives", () => {
    const first = extractTouchFromRequest({
      pathname: "/us/products/ceremonial-matcha",
      searchParams: new URLSearchParams("utm_source=instagram&utm_medium=bio&ref=meiqi15"),
      referer: "https://l.instagram.com/",
      currentHost: "guiruimatcha.com",
      now: new Date("2026-12-05T10:00:00.000Z"),
    })
    assert.equal(first.hasSignal, true)

    const m1 = mergeAttribution(null, first.touch, first.hasSignal)
    assert.equal(m1.changed, true)
    assert.equal(m1.next.first_touch.utm_source, "instagram")
    assert.equal(m1.next.first_touch.ref, "MEIQI15")
    assert.equal(m1.next.last_touch, undefined)

    // Plain internal navigation without new attribution signal does not change cookie.
    const plain = extractTouchFromRequest({
      pathname: "/us/cart",
      searchParams: new URLSearchParams(),
      referer: "https://guiruimatcha.com/us/products/ceremonial-matcha",
      currentHost: "guiruimatcha.com",
      now: new Date("2026-12-05T10:05:00.000Z"),
    })
    assert.equal(plain.hasSignal, false)
    const m2 = mergeAttribution(m1.next, plain.touch, plain.hasSignal)
    assert.equal(m2.changed, false)

    // New UTM campaign updates last_touch while keeping first_touch intact.
    const second = extractTouchFromRequest({
      pathname: "/us/brew",
      searchParams: new URLSearchParams("utm_source=google&gclid=test_gclid_1"),
      currentHost: "guiruimatcha.com",
      now: new Date("2026-12-05T10:10:00.000Z"),
    })
    const m3 = mergeAttribution(m2.next, second.touch, second.hasSignal)
    assert.equal(m3.changed, true)
    assert.equal(m3.next.first_touch.utm_source, "instagram")
    assert.equal(m3.next.last_touch?.utm_source, "google")
    assert.equal(m3.next.last_touch?.gclid, "test_gclid_1")

    const roundTrip = decodeAttribution(encodeAttribution(m3.next))
    assert.deepEqual(roundTrip, m3.next)

    const flat = flattenAttributionProperties(roundTrip)
    assert.equal(flat.first_touch_utm_source, "instagram")
    assert.equal(flat.last_touch_gclid, "test_gclid_1")
  })
})
