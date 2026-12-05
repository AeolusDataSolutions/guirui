import { signReviewLink } from "../order-links"
import {
  ambassadorInviteMatchesEmail,
  ambassadorJoinUrl,
  AmbassadorLinkError,
  ambassadorStatusMatchesEmail,
  ambassadorStatusRequestUrl,
  ambassadorStatusUrl,
  signAmbassadorInviteLink,
  signAmbassadorStatusLink,
  suggestAmbassadorCode,
  verifyAmbassadorInviteLink,
  verifyAmbassadorStatusLink,
} from "../ambassador-links"

const SECRET = "a".repeat(32)
const saved = { ...process.env }

afterEach(() => {
  process.env = { ...saved }
})

describe("ambassador invite links", () => {
  it("signs and verifies a valid invite token and rejects tampered or cross-purpose tokens", () => {
    const now = new Date("2026-12-01T00:00:00Z")
    const token = signAmbassadorInviteLink(
      { applicationId: "ambapp_123", email: "Mei@Example.com" },
      { secret: SECRET, now, ttlDays: 30 },
    )
    const verified = verifyAmbassadorInviteLink(token, {
      secret: SECRET,
      now: new Date("2026-12-10T00:00:00Z"),
    })
    expect(verified.applicationId).toBe("ambapp_123")
    expect(ambassadorInviteMatchesEmail(verified, "mei@example.com")).toBe(true)
    expect(ambassadorInviteMatchesEmail(verified, "other@example.com")).toBe(false)

    // Order review tokens must not verify as ambassador invite tokens.
    const reviewToken = signReviewLink(
      { orderId: "ord_1", productId: "prod_1", email: "mei@example.com" },
      { secret: SECRET, now },
    )
    expect(() => verifyAmbassadorInviteLink(reviewToken, { secret: SECRET, now })).toThrow(AmbassadorLinkError)

    // Tampered token fails signature check.
    const ciphertext = Buffer.from(token, "base64url")
    ciphertext[ciphertext.length - 1] ^= 1
    const flipped = ciphertext.toString("base64url")
    expect(() => verifyAmbassadorInviteLink(flipped, { secret: SECRET, now })).toThrow(AmbassadorLinkError)
  })

  it("rejects expired tokens with reason expired", () => {
    const now = new Date("2026-12-01T00:00:00Z")
    const token = signAmbassadorInviteLink(
      { applicationId: "ambapp_123", email: "mei@example.com" },
      { secret: SECRET, now, ttlDays: 1 },
    )
    try {
      verifyAmbassadorInviteLink(token, {
        secret: SECRET,
        now: new Date("2026-12-03T00:00:00Z"),
      })
      throw new Error("Expected expired error")
    } catch (error) {
      expect(error).toBeInstanceOf(AmbassadorLinkError)
      expect((error as AmbassadorLinkError).reason).toBe("expired")
    }
  })

  it("builds regional join URLs and suggests clean codes", () => {
    process.env.STOREFRONT_URL = "https://guiruimatcha.com/"
    expect(ambassadorJoinUrl("tok_1", "CA")).toBe("https://guiruimatcha.com/ca/ambassadors/join/tok_1")
    expect(ambassadorJoinUrl("tok_1", "US")).toBe("https://guiruimatcha.com/us/ambassadors/join/tok_1")

    expect(suggestAmbassadorCode("Mei Qi")).toBe("MEI15")
    expect(suggestAmbassadorCode("A")).toBe("A15")
    expect(suggestAmbassadorCode("   ")).toBe("GUIRUI15")
  })

  it("signs and verifies 24-hour status links and isolates them from invite and order tokens", () => {
    process.env.STOREFRONT_URL = "https://guiruimatcha.com/"
    const now = new Date("2026-12-01T00:00:00Z")
    const statusToken = signAmbassadorStatusLink(
      { ambassadorId: "amb_1", email: "Mei@Example.com" },
      { secret: SECRET, now, ttlHours: 24 },
    )
    const verified = verifyAmbassadorStatusLink(statusToken, {
      secret: SECRET,
      now: new Date("2026-12-01T12:00:00Z"),
    })
    expect(verified.ambassadorId).toBe("amb_1")
    expect(ambassadorStatusMatchesEmail(verified, "mei@example.com")).toBe(true)
    expect(ambassadorStatusMatchesEmail(verified, "other@example.com")).toBe(false)

    // Expired after 24 hours.
    expect(() =>
      verifyAmbassadorStatusLink(statusToken, {
        secret: SECRET,
        now: new Date("2026-12-02T01:00:00Z"),
      }),
    ).toThrow(AmbassadorLinkError)

    // Cross-purpose isolation: invite token must not verify as status token.
    const inviteToken = signAmbassadorInviteLink(
      { applicationId: "ambapp_1", email: "mei@example.com" },
      { secret: SECRET, now },
    )
    expect(() => verifyAmbassadorStatusLink(inviteToken, { secret: SECRET, now })).toThrow(AmbassadorLinkError)

    expect(ambassadorStatusUrl("tok_1", "CA")).toBe("https://guiruimatcha.com/ca/ambassadors/status/tok_1")
    expect(ambassadorStatusRequestUrl("US")).toBe("https://guiruimatcha.com/us/ambassadors/status")
  })
})
