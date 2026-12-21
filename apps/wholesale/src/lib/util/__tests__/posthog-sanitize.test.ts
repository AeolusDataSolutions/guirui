import assert from "node:assert/strict"
import { it } from "node:test"

import { analyticsProperties, permitsAnalytics } from "../../analytics/posthog.ts"

it("honors GPC and Do Not Track", () => {
  assert.equal(permitsAnalytics({ globalPrivacyControl: true }), false)
  assert.equal(permitsAnalytics({ doNotTrack: "1" }), false)
  assert.equal(permitsAnalytics({ doNotTrack: "0" }), true)
})

it("omits private pages, raw errors, replay and unknown events", () => {
  for (const path of ["account", "checkout", "order", "reset-password"]) {
    const url = new URL("https://example.com/ca/" + path + "/secret?email=private")
    assert.equal(analyticsProperties("$pageview", url), null)
    assert.equal(analyticsProperties("$snapshot", url), null)
    assert.equal(analyticsProperties("$autocapture", url), null)
    assert.equal(analyticsProperties("raw error", url), null)
    assert.deepEqual(analyticsProperties("client_error", url), { market: "ca" })
  }
})

it("keeps invitation tokens out of analytics, including offer paths", () => {
  for (const path of ["apply?invite=secret&utm_source=email", "apply/Ab3_xY-9Qw2Ez7Lk"]) {
    const url = new URL("https://example.com/us/" + path)
    const page = analyticsProperties("$pageview", url)
    assert.equal(page?.$current_url, "https://example.com/us/apply")
    assert.equal(page?.$pathname, "/us/apply")
    assert.deepEqual(analyticsProperties("application_started", url), { market: "us" })
  }
})

it("reports only rounded public metrics without raw URLs, IDs or DOM entries", () => {
  const url = new URL("https://example.com/ca/products/secret?email=private")
  const metric = { name: "LCP", value: 1200.8, viewport: "mobile", id: "secret", entries: ["private"] }
  assert.deepEqual(analyticsProperties("web_vital", url, metric), {
    market: "ca",
    section: "products",
    viewport: "mobile",
    name: "LCP",
    value: 1201,
  })
  assert.equal(analyticsProperties("web_vital", url, { ...metric, name: "CLS", value: 0.00931 })?.value, 0.009)
  assert.equal(analyticsProperties("web_vital", url, { ...metric, name: "INP", value: 217.2 })?.value, 217)
  assert.equal(analyticsProperties("web_vital", url, { ...metric, name: "TTFB" }), null)
  for (const section of ["apply", "account", "checkout", "order", "cart"]) {
    const privateUrl = new URL("/ca/" + section, url)
    assert.equal(analyticsProperties("web_vital", privateUrl, metric), null)
  }
})
