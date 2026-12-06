import {
  LandingAttributionSchema,
  extractOrderAttribution,
  flattenAttribution,
} from "../attribution"
import { isServerPostHogEnabled, pseudonymousDistinctId } from "../posthog"

describe("backend attribution and posthog helpers", () => {
  it("validates and flattens valid attribution metadata", () => {
    const attribution = {
      first_touch: {
        landing_path: "/us/products/ceremonial-matcha",
        referrer_host: "www.google.com",
        utm_source: "google",
        utm_medium: "cpc",
        gclid: "gclid_123",
        landed_at: "2026-12-05T10:00:00.000Z",
      },
      last_touch: {
        landing_path: "/us",
        utm_source: "newsletter",
        ref: "MEIQI15",
        landed_at: "2026-12-05T12:00:00.000Z",
      },
    }

    expect(LandingAttributionSchema.safeParse(attribution).success).toBe(true)
    const extracted = extractOrderAttribution({ attribution })
    expect(extracted).toEqual(attribution)

    expect(flattenAttribution(extracted)).toEqual({
      first_touch_landing_path: "/us/products/ceremonial-matcha",
      first_touch_referrer_host: "www.google.com",
      first_touch_utm_source: "google",
      first_touch_utm_medium: "cpc",
      first_touch_gclid: "gclid_123",
      last_touch_landing_path: "/us",
      last_touch_utm_source: "newsletter",
      last_touch_ref: "MEIQI15",
    })
  })

  it("drops malformed attribution metadata safely", () => {
    expect(extractOrderAttribution(null)).toBeNull()
    expect(extractOrderAttribution({ attribution: { bad: true } })).toBeNull()
  })

  it("hashes emails pseudonymously and reports disabled when POSTHOG_API_KEY is unset", () => {
    const id = pseudonymousDistinctId("guest", "Buyer@Example.com")
    expect(id).toMatch(/^guest_[a-f0-9]{24}$/)
    expect(id).toBe(pseudonymousDistinctId("guest", "buyer@example.com"))

    const prev = process.env.POSTHOG_API_KEY
    delete process.env.POSTHOG_API_KEY
    expect(isServerPostHogEnabled()).toBe(false)
    if (prev !== undefined) process.env.POSTHOG_API_KEY = prev
  })
})
