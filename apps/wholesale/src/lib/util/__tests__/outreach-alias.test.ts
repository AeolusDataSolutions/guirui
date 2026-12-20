import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { readFileSync } from "node:fs"
import { sanitizePostHogEvent } from "../../analytics/posthog.ts"
import {
  buildApplyAlternates,
  resolveApplyRobots,
} from "../apply-metadata.ts"
import {
  decodeAttribution,
  encodeAttribution,
  extractTouchFromRequest,
  matchOutreachAlias,
  mergeAttribution,
  sanitizeUrlForAnalytics,
  type LandingAttribution,
} from "../attribution.ts"

const HOST = "wholesale.guiruimatcha.com"

function land(
  pathname: string,
  query = "",
  existing: LandingAttribution | null = null,
  at = "2026-12-16T10:00:00.000Z"
) {
  const { touch, hasSignal } = extractTouchFromRequest({
    pathname,
    searchParams: new URLSearchParams(query),
    currentHost: HOST,
    now: new Date(at),
  })
  return { touch, hasSignal, ...mergeAttribution(existing, touch, hasSignal) }
}

describe("outreach short links", () => {
  const cases = [
    ["/us/apply/e", "us", "email", "/us/apply"],
    ["/us/apply/f", "us", "contact_form", "/us/apply"],
    ["/ca/apply/e", "ca", "email", "/ca/apply"],
    ["/ca/apply/f", "ca", "contact_form", "/ca/apply"],
  ] as const

  for (const [path, market, channel, target] of cases) {
    it(`maps ${path}`, () => {
      const alias = matchOutreachAlias(path)
      assert.equal(alias?.market, market)
      assert.equal(alias?.channel, channel)
      assert.equal(alias?.targetPath, target)
      const { touch, hasSignal } = land(path)
      assert.equal(hasSignal, true)
      assert.equal(touch.utm_source, "cafe_outreach")
      assert.equal(touch.utm_medium, channel)
      assert.equal(touch.landing_path, path)
    })
  }

  it("rejects every other path", () => {
    for (const path of [
      "/us/apply/x",
      "/us/apply/email",
      "/us/apply/e/",
      "/us/apply/e/extra",
      "/US/apply/e",
      "/ca/apply/g",
      "/gb/apply/e",
      "/us/account/e",
      "/us/reset-password/e",
      "/us/apply",
      "/ca/apply",
      "",
    ]) {
      assert.equal(matchOutreachAlias(path), null, path)
    }
    assert.equal(matchOutreachAlias(null), null)
    assert.equal(matchOutreachAlias("__proto__"), null)
    assert.equal(matchOutreachAlias("constructor"), null)
    const plain = land("/us/apply/x")
    assert.equal(plain.touch.utm_source, undefined)
    assert.equal(plain.hasSignal, false)
  })

  it("maps a café's own offer link to the same form, as email", () => {
    const path = "/ca/apply/Ab3_xY-9Qw2Ez7Lk"
    const alias = matchOutreachAlias(path)
    assert.equal(alias?.market, "ca")
    assert.equal(alias?.channel, "email")
    assert.equal(alias?.offerToken, "Ab3_xY-9Qw2Ez7Lk")
    assert.equal(alias?.aliasPath, path)
    assert.equal(alias?.targetPath, "/ca/apply?offer=Ab3_xY-9Qw2Ez7Lk")
    const { touch, hasSignal } = land(path)
    assert.equal(hasSignal, true)
    assert.equal(touch.utm_source, "cafe_outreach")
    assert.equal(touch.utm_medium, "email")
    assert.equal(touch.utm_content, "offer_link")
    // The token never reaches analytics.
    assert.equal(touch.landing_path, "/ca/apply/[offer]")
    for (const bad of [
      "/ca/apply/Ab3_xY-9Qw2Ez7L",
      "/ca/apply/Ab3_xY-9Qw2Ez7Lkx",
      "/ca/apply/Ab3_xY-9Qw2Ez7L!",
      "/gb/apply/Ab3_xY-9Qw2Ez7Lk",
      "/ca/apply/Ab3_xY-9Qw2Ez7Lk/",
      "/ca/account/Ab3_xY-9Qw2Ez7Lk",
    ]) {
      assert.equal(matchOutreachAlias(bad), null, bad)
    }
  })

  it("derives the channel from the path, not from query parameters", () => {
    const { touch } = land(
      "/us/apply/e",
      "utm_source=spoof&utm_medium=paid&utm_campaign=x&gclid=abc&ref=ABC123&cafe_id=7"
    )
    assert.equal(touch.utm_source, "cafe_outreach")
    assert.equal(touch.utm_medium, "email")
    assert.equal(touch.utm_campaign, undefined)
    assert.equal(touch.gclid, undefined)
    assert.equal(touch.ref, undefined)
  })

  it("never tags a signed invitation link", () => {
    const { touch, hasSignal } = land("/us/apply/e", "invite=tok")
    assert.equal(touch.utm_source, undefined)
    assert.equal(hasSignal, false)
    const plain = land("/us/apply", "invite=tok")
    assert.equal(plain.touch.utm_source, undefined)
    assert.equal(plain.hasSignal, false)
  })

  it("leaves untagged and explicit UTM links unchanged", () => {
    assert.equal(land("/us/apply").hasSignal, false)
    assert.equal(land("/ca/apply").hasSignal, false)
    const tagged = land("/us/apply", "utm_source=qr&utm_medium=sample-tin")
    assert.equal(tagged.touch.utm_source, "qr")
    assert.equal(tagged.touch.utm_medium, "sample-tin")
  })

  it("keeps the outreach touch when the buyer moves on or returns directly", () => {
    const first = land("/us/apply/e")
    assert.equal(first.changed, true)
    const form = land("/us/apply", "", first.next)
    assert.equal(form.changed, false)
    const direct = land("/us/guides", "", form.next)
    assert.equal(direct.changed, false)
    assert.equal(direct.next.first_touch.utm_medium, "email")
    assert.equal(direct.next.last_touch, undefined)
  })

  it("does not erase an earlier touch and records a later outreach touch as last", () => {
    const direct = land("/us/apply", "utm_source=qr")
    const alias = land("/us/apply/e", "", direct.next)
    assert.equal(alias.changed, true)
    assert.equal(alias.next.first_touch.utm_source, "qr")
    assert.equal(alias.next.last_touch?.utm_medium, "email")
    const after = land("/us/apply", "", alias.next)
    assert.equal(after.changed, false)
    const second = land("/us/apply/f", "", alias.next)
    assert.equal(second.next.first_touch.utm_source, "qr")
    assert.equal(second.next.last_touch?.utm_medium, "contact_form")
  })

  it("survives the cookie round trip", () => {
    const { next } = land("/ca/apply/f")
    const decoded = decodeAttribution(encodeAttribution(next))
    assert.equal(decoded?.first_touch.utm_source, "cafe_outreach")
    assert.equal(decoded?.first_touch.utm_medium, "contact_form")
  })

  it("ignores first-party guiruimatcha referers behind a proxy container host", () => {
    const alias = land("/us/apply/e")
    const followUp = extractTouchFromRequest({
      pathname: "/us/account",
      searchParams: new URLSearchParams(),
      referer: "https://staging-wholesale.guiruimatcha.com/us/apply/e",
      currentHost: "0.0.0.0",
      now: new Date("2026-12-16T10:01:00.000Z"),
    })
    assert.equal(followUp.hasSignal, false)
    assert.equal(followUp.touch.referrer_host, undefined)
    const merged = mergeAttribution(alias.next, followUp.touch, followUp.hasSignal)
    assert.equal(merged.changed, false)
    assert.equal(merged.next.first_touch.utm_source, "cafe_outreach")
    assert.equal(merged.next.first_touch.utm_medium, "email")
    assert.equal(merged.next.last_touch, undefined)
  })
})

describe("analytics for short links", () => {
  it("strips every query string from a short link URL", () => {
    assert.equal(
      sanitizeUrlForAnalytics(
        `https://${HOST}/us/apply/e?name=Bob&email=a@b.com&cafe_id=42&utm_source=x#frag`
      ),
      `https://${HOST}/us/apply/e`
    )
  })

  it("keeps only attribution keys on other URLs", () => {
    assert.equal(
      sanitizeUrlForAnalytics(
        `https://${HOST}/us/apply?invite=tok&cafe_id=42&name=Bob&utm_source=qr`
      ),
      `https://${HOST}/us/apply?utm_source=qr`
    )
  })

  it("tags a short link pageview with channel and market", () => {
    for (const [path, market, channel] of [
      ["/us/apply/e", "us", "email"],
      ["/us/apply/f", "us", "contact_form"],
      ["/ca/apply/e", "ca", "email"],
      ["/ca/apply/f", "ca", "contact_form"],
    ] as const) {
      const event = sanitizePostHogEvent({
        event: "$pageview",
        properties: {
          $current_url: `https://${HOST}${path}?cafe_id=9&email=a@b.com`,
          $pathname: path,
        },
      })
      assert.deepEqual(event.properties, {
        $current_url: `https://${HOST}${path}`,
        $pathname: path,
        utm_source: "cafe_outreach",
        utm_medium: channel,
        outreach_market: market,
        outreach_channel: channel,
      })
    }
  })

  it("does not tag an invitation link or a regional page", () => {
    const invite = sanitizePostHogEvent({
      event: "$pageview",
      properties: { $current_url: `https://${HOST}/us/apply/e?invite=secret` },
    })
    assert.equal((invite.properties as Record<string, unknown>).outreach_channel, undefined)
    assert.equal(
      invite.properties?.$current_url,
      `https://${HOST}/us/apply/e`
    )
    const regional = sanitizePostHogEvent({
      event: "$pageview",
      properties: { $current_url: `https://${HOST}/us/apply` },
    })
    assert.equal((regional.properties as Record<string, unknown>).outreach_channel, undefined)
  })
})

describe("apply page metadata", () => {
  it("marks an alias noindex and leaves the regional page indexable", () => {
    assert.deepEqual(
      resolveApplyRobots({ isOutreachAlias: true, isStaging: false }),
      { index: false, follow: true }
    )
    assert.equal(
      resolveApplyRobots({ isOutreachAlias: false, isStaging: false }),
      undefined
    )
    assert.deepEqual(
      resolveApplyRobots({ isOutreachAlias: true, isStaging: true }),
      { index: false, follow: false }
    )
  })

  it("keeps the regional page canonical", () => {
    const alternates = buildApplyAlternates({
      origin: `https://${HOST}`,
      countryCode: "ca",
      countryCodes: ["us", "ca"],
      defaultCountry: "us",
    })
    assert.equal(alternates.canonical, `https://${HOST}/ca/apply`)
  })

  it("keeps the aliases out of the sitemap", () => {
    const source = readFileSync(
      new URL("../../../app/sitemap.ts", import.meta.url),
      "utf8"
    )
    assert.ok(!source.includes("/apply/e"))
    assert.ok(!source.includes("/apply/f"))
  })
})
