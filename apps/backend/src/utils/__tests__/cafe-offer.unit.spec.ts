import {
  CAFE_OFFER_TOKEN_PATTERN,
  cafeOfferExpiry,
  cafeOfferPrefill,
  cafeOfferStatus,
  generateCafeOfferCode,
  generateCafeOfferToken,
  isCafeOfferToken,
  parseCafeOfferRow,
} from "../cafe-offer"

describe("cafe offer helpers", () => {
  it("makes 16-character url-safe tokens that never repeat", () => {
    const tokens = new Set(Array.from({ length: 500 }, generateCafeOfferToken))
    expect(tokens.size).toBe(500)
    for (const token of tokens) expect(token).toMatch(CAFE_OFFER_TOKEN_PATTERN)
    expect(isCafeOfferToken("e")).toBe(false)
    expect(isCafeOfferToken("../../etc/passwd")).toBe(false)
    expect(isCafeOfferToken(undefined)).toBe(false)
  })

  it("makes readable codes without look-alike characters", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateCafeOfferCode()).toMatch(/^GR-BOX-[2-9A-HJ-NP-Z]{8}$/)
    }
  })

  it("tells open, expired and claimed offers apart", () => {
    const now = new Date("2026-12-20T00:00:00Z")
    const expires = cafeOfferExpiry(now, 60)
    expect(expires.toISOString()).toBe("2027-02-18T00:00:00.000Z")
    expect(cafeOfferStatus({ expires_at: expires }, now)).toBe("open")
    expect(cafeOfferStatus({ expires_at: now }, now)).toBe("expired")
    expect(cafeOfferStatus({ expires_at: expires, company_id: "comp_1" }, now)).toBe("claimed")
  })

  it("never puts the email in the public prefill", () => {
    const prefill = cafeOfferPrefill({
      country: "ca",
      business_name: "Cafe",
      address: "1 Main",
      city: "Vancouver",
      state: "BC",
      zip: "V6B 1A1",
      website_or_social: null,
      email: "owner@cafe.example.com",
    })
    expect(prefill).not.toHaveProperty("email")
    expect(prefill.country).toBe("ca")
  })

  it("checks bulk rows", () => {
    expect(parseCafeOfferRow({ country: "UK", business_name: "A", email: "a@b.co" })).toEqual({
      ok: false,
      reason: "country must be us or ca",
    })
    expect(parseCafeOfferRow({ country: "us", business_name: " ", email: "a@b.co" })).toEqual({
      ok: false,
      reason: "business_name is required",
    })
    expect(parseCafeOfferRow({ country: "us", business_name: "A", email: "nope" })).toEqual({
      ok: false,
      reason: "email is not valid",
    })
    const ok = parseCafeOfferRow({
      country: " CA ",
      business_name: " Birch ",
      email: " Info@Birch.Example.com ",
      zip: "",
    })
    expect(ok).toEqual({
      ok: true,
      row: {
        external_id: null,
        country: "ca",
        business_name: "Birch",
        address: null,
        city: null,
        state: null,
        zip: null,
        website_or_social: null,
        email: "info@birch.example.com",
      },
    })
  })
})
