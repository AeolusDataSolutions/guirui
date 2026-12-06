import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  decodeAttribution,
  encodeAttribution,
  extractExternalReferrerHost,
  extractTouchFromRequest,
  mergeAttribution,
  sanitizeUrlForAnalytics,
} from "../attribution.ts"

describe("attribution utility (wholesale)", () => {
  it("extracts external referrers and ignores internal guiruimatcha subdomains", () => {
    assert.equal(
      extractExternalReferrerHost(
        "https://guiruimatcha.com/us/partners",
        "wholesale.guiruimatcha.com"
      ),
      undefined
    )
    assert.equal(
      extractExternalReferrerHost(
        "https://faire.com/brand/guirui",
        "wholesale.guiruimatcha.com"
      ),
      "faire.com"
    )
  })

  it("tracks first_touch and last_touch UTMs across wholesale visits", () => {
    const first = extractTouchFromRequest({
      pathname: "/us/apply",
      searchParams: new URLSearchParams("utm_source=qr&utm_medium=sample-tin"),
      currentHost: "wholesale.guiruimatcha.com",
      now: new Date("2026-12-05T12:00:00.000Z"),
    })
    const m1 = mergeAttribution(null, first.touch, first.hasSignal)
    assert.equal(m1.changed, true)
    assert.equal(m1.next.first_touch.utm_source, "qr")
    assert.equal(
      decodeAttribution(encodeAttribution(m1.next))?.first_touch.landing_path,
      "/us/apply"
    )
    assert.equal(
      sanitizeUrlForAnalytics(
        "https://wholesale.guiruimatcha.com/us/reset-password?token=secret&utm_source=email"
      ),
      "https://wholesale.guiruimatcha.com/us/reset-password?utm_source=email"
    )
  })
})
