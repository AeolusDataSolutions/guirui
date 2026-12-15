import {
  resolveWholesaleInviteSecret,
  signWholesaleInvite,
  verifyWholesaleInvite,
} from "../wholesale-invite-links"

const secret = "unit-test-jwt-secret"
const now = new Date("2026-01-01T00:00:00Z")
const daysLater = (days: number) => new Date(now.getTime() + days * 86_400_000)
const email = "buyer@example.com"

const sign = () => signWholesaleInvite(email, { secret, now })

describe("wholesale invite links", () => {
  it("round trips the email, trimmed and lowercased", () => {
    const token = signWholesaleInvite("  Buyer@Example.COM ", { secret, now })

    expect(verifyWholesaleInvite(token, { secret, now })).toEqual({
      status: "valid",
      email,
    })
  })

  it("is valid for 30 days and expired from then on", () => {
    const token = sign()

    expect(
      verifyWholesaleInvite(token, { secret, now: daysLater(29.9) }).status,
    ).toBe("valid")
    expect(
      verifyWholesaleInvite(token, { secret, now: daysLater(30) }),
    ).toEqual({ status: "expired" })
  })

  it("honors a custom ttl", () => {
    const token = signWholesaleInvite(email, { secret, now, ttlDays: 1 })

    expect(
      verifyWholesaleInvite(token, { secret, now: daysLater(1) }),
    ).toEqual({ status: "expired" })
  })

  it("rejects a token with any altered byte", () => {
    const bytes = Buffer.from(sign(), "base64url")

    for (let index = 0; index < bytes.length; index++) {
      const altered = Buffer.from(bytes)
      altered[index] ^= 0x01
      expect(
        verifyWholesaleInvite(altered.toString("base64url"), { secret, now }),
      ).toEqual({ status: "invalid" })
    }
  })

  it("rejects a token made with another secret", () => {
    expect(
      verifyWholesaleInvite(sign(), { secret: "another-secret", now }),
    ).toEqual({ status: "invalid" })
  })

  it.each(["", "garbage", "not base64url!", "AQ", "a".repeat(200)])(
    "rejects %j",
    (token) => {
      expect(verifyWholesaleInvite(token, { secret, now })).toEqual({
        status: "invalid",
      })
    },
  )

  it("does not expose the email in the token", () => {
    const token = sign()
    const decoded = Buffer.from(token, "base64url").toString("latin1")

    for (const text of [token, decoded]) {
      expect(text).not.toContain(email)
      expect(text).not.toContain(Buffer.from(email).toString("base64url"))
      expect(text).not.toContain(Buffer.from(email).toString("base64"))
    }
  })

  it("refuses to sign or verify without a secret", () => {
    expect(() => signWholesaleInvite(email, { secret: "" })).toThrow()
    expect(() => verifyWholesaleInvite(sign(), { secret: "" })).toThrow()
  })

  it("refuses to sign an empty email", () => {
    expect(() => signWholesaleInvite("   ", { secret })).toThrow()
  })

  it("reads the jwt secret from the config module", () => {
    const container = (jwtSecret?: string) =>
      ({
        resolve: () => ({ projectConfig: { http: { jwtSecret } } }),
      }) as never

    expect(resolveWholesaleInviteSecret(container(secret))).toBe(secret)
    expect(() => resolveWholesaleInviteSecret(container())).toThrow()
  })
})
