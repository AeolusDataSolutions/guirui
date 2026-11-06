import { createCipheriv, hkdfSync, randomBytes } from "crypto"
import {
  ORDER_LINK_TTL_DAYS,
  OrderLinkError,
  emailHash,
  helpUrl,
  orderLinkMatchesEmail,
  reviewUrl,
  signHelpLink,
  signReviewLink,
  storefrontUrl,
  verifyOrderLink,
} from "../order-links"

const SECRET = "x".repeat(32)
const NOW = new Date("2026-11-05T12:00:00.000Z")
const DAY_SECONDS = 86400
const EMAIL = "Ada@Example.com"
const ORDER_ID = "order_01SECRETIDENTIFIER9876"

const ENV_KEYS = ["ORDER_LINK_SECRET", "STOREFRONT_URL"] as const
const savedEnv: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key]
  }
  process.env.ORDER_LINK_SECRET = SECRET
  process.env.STOREFRONT_URL = "https://shop.example.com"
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = savedEnv[key]
    }
  }
})

/**
 * Independent reference for the token format in contract section 8.1:
 * version(1) | iv(12) | ciphertext | tag(16), AES-256-GCM, key from
 * HKDF-SHA256(secret, salt "guirui-order-links", info "v1", 32 bytes).
 */
function sealRaw(
  plaintext: string,
  opts: { secret?: string; version?: number; info?: string } = {}
): string {
  const key = Buffer.from(
    hkdfSync("sha256", opts.secret ?? SECRET, "guirui-order-links", opts.info ?? "v1", 32)
  )
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const bytes = Buffer.concat([
    Buffer.from([opts.version ?? 0x01]),
    iv,
    ciphertext,
    cipher.getAuthTag(),
  ])
  return bytes.toString("base64url")
}

function encodePayload(value: unknown): string {
  return JSON.stringify(value)
}

function futureExpiry(): number {
  return Math.floor(NOW.getTime() / 1000) + DAY_SECONDS
}

function expectOrderLinkError(fn: () => unknown, reason: string) {
  let caught: unknown
  try {
    fn()
  } catch (error) {
    caught = error
  }
  expect(caught).toBeInstanceOf(OrderLinkError)
  expect((caught as OrderLinkError).reason).toBe(reason)
}

describe("encrypted order link tokens", () => {
  it("is one base64url segment whose first byte is the version 0x01", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(Buffer.from(token, "base64url")[0]).toBe(0x01)
  })

  it("round-trips a review link and reports its fields and expiry", () => {
    const token = signReviewLink(
      { orderId: ORDER_ID, productId: "prod_9", email: EMAIL },
      { now: NOW }
    )

    expect(verifyOrderLink(token, { now: NOW })).toEqual({
      kind: "review",
      orderId: ORDER_ID,
      productId: "prod_9",
      emailHash: emailHash(EMAIL),
      expiresAt: new Date(NOW.getTime() + ORDER_LINK_TTL_DAYS * DAY_SECONDS * 1000),
    })
  })

  it("round-trips a help link without a product id", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })

    expect(verifyOrderLink(token, { now: NOW })).toEqual({
      kind: "help",
      orderId: ORDER_ID,
      emailHash: emailHash(EMAIL),
      expiresAt: new Date(NOW.getTime() + ORDER_LINK_TTL_DAYS * DAY_SECONDS * 1000),
    })
  })

  it("does not reveal the order id in the token or in its base64 decoding", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })
    const decoded = Buffer.from(token, "base64url").toString("latin1")

    expect(token).not.toContain(ORDER_ID)
    expect(token).not.toContain("order_")
    expect(decoded).not.toContain(ORDER_ID)
    expect(decoded).not.toContain("order_")
  })

  it("never puts the plaintext email in the token or its decoding", () => {
    const token = signReviewLink(
      { orderId: ORDER_ID, productId: "prod_9", email: EMAIL },
      { now: NOW }
    )
    const decoded = Buffer.from(token, "base64url").toString("latin1")

    expect(token).not.toContain("example")
    expect(decoded).not.toContain("Ada")
    expect(decoded).not.toContain("example")
  })

  it("uses a fresh IV, so signing the same input twice gives different tokens", () => {
    const input = { orderId: ORDER_ID, email: EMAIL }

    expect(signHelpLink(input, { now: NOW })).not.toBe(signHelpLink(input, { now: NOW }))
  })

  it("accepts a payload sealed with the documented key schedule", () => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "order_1", e: emailHash(EMAIL), x: futureExpiry() })
    )

    expect(verifyOrderLink(token, { now: NOW }).orderId).toBe("order_1")
  })

  it("rejects a payload sealed with a different HKDF info string", () => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "order_1", e: emailHash(EMAIL), x: futureExpiry() }),
      { info: "v2" }
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "bad_signature")
  })

  it("rejects tampering with any byte after the version byte as bad_signature", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })
    const bytes = Buffer.from(token, "base64url")

    for (let index = 1; index < bytes.length; index += 1) {
      const forged = Buffer.from(bytes)
      forged[index] ^= 0x01
      expectOrderLinkError(
        () => verifyOrderLink(forged.toString("base64url"), { now: NOW }),
        "bad_signature"
      )
    }
  })

  it("rejects a token whose authentication tag has lost its last byte as bad_signature", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })
    const bytes = Buffer.from(token, "base64url")
    const shortened = bytes.subarray(0, bytes.length - 1).toString("base64url")

    expectOrderLinkError(() => verifyOrderLink(shortened, { now: NOW }), "bad_signature")
  })

  it("rejects a token signed with a different secret as bad_signature", () => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "order_2", e: emailHash(EMAIL), x: futureExpiry() }),
      { secret: "z".repeat(32) }
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "bad_signature")
  })

  it("uses an explicit secret option over the environment", () => {
    const other = "y".repeat(40)
    const token = signHelpLink({ orderId: "order_4", email: EMAIL }, { now: NOW, secret: other })

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "bad_signature")
    expect(verifyOrderLink(token, { now: NOW, secret: other }).orderId).toBe("order_4")
  })

  it("honours a ttlDays override", () => {
    const token = signHelpLink(
      { orderId: "order_3", email: EMAIL },
      { now: NOW, ttlDays: 2 }
    )

    expect(verifyOrderLink(token, { now: NOW }).expiresAt.getTime()).toBe(
      NOW.getTime() + 2 * DAY_SECONDS * 1000
    )
  })

  it("rejects an expired link at the expiry instant and accepts one second earlier", () => {
    const token = signHelpLink({ orderId: "order_2", email: EMAIL }, { now: NOW, ttlDays: 1 })
    const expiryMs = NOW.getTime() + DAY_SECONDS * 1000

    expect(verifyOrderLink(token, { now: new Date(expiryMs - 1000) }).orderId).toBe("order_2")
    expectOrderLinkError(() => verifyOrderLink(token, { now: new Date(expiryMs) }), "expired")
    expectOrderLinkError(
      () => verifyOrderLink(token, { now: new Date(expiryMs + 60 * 60 * 1000) }),
      "expired"
    )
  })
})

describe("verifyOrderLink malformed input", () => {
  it.each([
    ["an empty string", ""],
    ["a single character", "a"],
    ["three bytes of noise", "abc"],
    ["characters outside base64url", "not a token!"],
    ["a dotted token from the old format", "eyJrIjoiaGVscCJ9.c2ln"],
    ["the old tilde format", "eyJrIjoiaGVscCJ9~c2ln"],
  ])("rejects %s as malformed", (_label, token) => {
    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })

  it("rejects a token truncated below the minimum length as malformed", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })

    expectOrderLinkError(() => verifyOrderLink(token.slice(0, 20), { now: NOW }), "malformed")
  })

  it("rejects a token with a padding character as malformed", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })

    expectOrderLinkError(() => verifyOrderLink(`${token}=`, { now: NOW }), "malformed")
  })

  it.each([
    ["version 0x00", 0x00],
    ["version 0x02", 0x02],
    ["version 0xff", 0xff],
  ])("rejects %s as malformed", (_label, version) => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "order_1", e: emailHash(EMAIL), x: futureExpiry() }),
      { version }
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })

  it("rejects a token whose version byte has been changed as malformed", () => {
    const token = signHelpLink({ orderId: ORDER_ID, email: EMAIL }, { now: NOW })
    const bytes = Buffer.from(token, "base64url")
    bytes[0] = 0x02

    expectOrderLinkError(
      () => verifyOrderLink(bytes.toString("base64url"), { now: NOW }),
      "malformed"
    )
  })

  it("rejects a validly sealed payload that is not JSON", () => {
    expectOrderLinkError(
      () => verifyOrderLink(sealRaw("not json at all"), { now: NOW }),
      "malformed"
    )
  })

  it.each([
    ["an array", [1, 2, 3]],
    ["null", null],
    ["a string", "review"],
    ["a number", 42],
  ])("rejects a validly sealed payload that is %s", (_label, value) => {
    expectOrderLinkError(
      () => verifyOrderLink(sealRaw(encodePayload(value)), { now: NOW }),
      "malformed"
    )
  })

  it("rejects an unknown link kind", () => {
    const token = sealRaw(
      encodePayload({ k: "refund", o: "order_1", e: emailHash(EMAIL), x: futureExpiry() })
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })

  it("rejects a review link without a product id", () => {
    const token = sealRaw(
      encodePayload({ k: "review", o: "order_1", e: emailHash(EMAIL), x: futureExpiry() })
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })

  it("rejects a payload with an empty order id", () => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "", e: emailHash(EMAIL), x: futureExpiry() })
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })

  it("rejects a payload whose email hash is not 16 lowercase hex characters", () => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "order_1", e: "ADA@EXAMPLE.COM", x: futureExpiry() })
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })

  it.each([
    ["a missing expiry", undefined],
    ["a fractional expiry", futureExpiry() + 0.5],
    ["a string expiry", "tomorrow"],
    ["a zero expiry", 0],
  ])("rejects a payload with %s", (_label, x) => {
    const token = sealRaw(
      encodePayload({ k: "help", o: "order_1", e: emailHash(EMAIL), x })
    )

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "malformed")
  })
})

describe("secret handling", () => {
  it("fails to sign with missing_secret when the env var is unset", () => {
    delete process.env.ORDER_LINK_SECRET

    expectOrderLinkError(
      () => signHelpLink({ orderId: "order_1", email: EMAIL }, { now: NOW }),
      "missing_secret"
    )
  })

  it("fails to verify with missing_secret when the env var is unset", () => {
    const token = signHelpLink({ orderId: "order_1", email: EMAIL }, { now: NOW })
    delete process.env.ORDER_LINK_SECRET

    expectOrderLinkError(() => verifyOrderLink(token, { now: NOW }), "missing_secret")
  })

  it("reports missing_secret before looking at a malformed token", () => {
    delete process.env.ORDER_LINK_SECRET

    expectOrderLinkError(() => verifyOrderLink("not a token!", { now: NOW }), "missing_secret")
  })

  it("rejects a secret shorter than 32 characters", () => {
    expectOrderLinkError(
      () =>
        signHelpLink(
          { orderId: "order_1", email: EMAIL },
          { now: NOW, secret: "x".repeat(31) }
        ),
      "missing_secret"
    )
  })

  it("accepts a secret of exactly 32 characters", () => {
    const token = signHelpLink(
      { orderId: "order_1", email: EMAIL },
      { now: NOW, secret: "x".repeat(32) }
    )

    expect(verifyOrderLink(token, { now: NOW, secret: "x".repeat(32) }).orderId).toBe("order_1")
  })

  it("treats an empty secret as missing", () => {
    process.env.ORDER_LINK_SECRET = ""

    expectOrderLinkError(
      () => signHelpLink({ orderId: "order_1", email: EMAIL }, { now: NOW }),
      "missing_secret"
    )
  })

  it("rejects signing with an empty order id as malformed", () => {
    expectOrderLinkError(
      () => signHelpLink({ orderId: "", email: EMAIL }, { now: NOW }),
      "malformed"
    )
  })
})

describe("emailHash and orderLinkMatchesEmail", () => {
  it("produces a 16 character lowercase hex digest", () => {
    expect(emailHash(EMAIL)).toMatch(/^[0-9a-f]{16}$/)
  })

  it("ignores case and surrounding whitespace", () => {
    expect(emailHash("  Ada@Example.COM \n")).toBe(emailHash("ada@example.com"))
  })

  it("produces different hashes for different addresses", () => {
    expect(emailHash("ada@example.com")).not.toBe(emailHash("bob@example.com"))
  })

  it("matches the link email regardless of case and whitespace", () => {
    const token = signHelpLink({ orderId: "order_1", email: EMAIL }, { now: NOW })
    const link = verifyOrderLink(token, { now: NOW })

    expect(orderLinkMatchesEmail(link, "  ADA@example.com ")).toBe(true)
    expect(orderLinkMatchesEmail(link, "ada@example.com")).toBe(true)
  })

  it("does not match a different email", () => {
    const token = signHelpLink({ orderId: "order_1", email: EMAIL }, { now: NOW })
    const link = verifyOrderLink(token, { now: NOW })

    expect(orderLinkMatchesEmail(link, "bob@example.com")).toBe(false)
  })
})

describe("storefront URL builders", () => {
  const TOKEN = "payload-token"

  it("defaults the country prefix to us when null or undefined", () => {
    expect(storefrontUrl("/faq", null)).toBe("https://shop.example.com/us/faq")
    expect(storefrontUrl("/faq")).toBe("https://shop.example.com/us/faq")
    expect(reviewUrl(TOKEN, null)).toBe("https://shop.example.com/us/review/payload-token")
    expect(helpUrl(TOKEN, undefined)).toBe(
      "https://shop.example.com/us/order/help/payload-token"
    )
  })

  it("lowercases an uppercase country code", () => {
    expect(storefrontUrl("/faq", "CA")).toBe("https://shop.example.com/ca/faq")
    expect(helpUrl(TOKEN, "CA")).toBe("https://shop.example.com/ca/order/help/payload-token")
  })

  it("falls back to us for an empty country code", () => {
    expect(storefrontUrl("/faq", "")).toBe("https://shop.example.com/us/faq")
  })

  it("strips a trailing slash from STOREFRONT_URL", () => {
    process.env.STOREFRONT_URL = "https://shop.example.com/"

    expect(storefrontUrl("/faq", "ca")).toBe("https://shop.example.com/ca/faq")
    expect(reviewUrl(TOKEN, "ca")).toBe("https://shop.example.com/ca/review/payload-token")
  })

  it("adds a leading slash to a path given without one", () => {
    expect(storefrontUrl("faq", "us")).toBe("https://shop.example.com/us/faq")
  })

  it("throws when STOREFRONT_URL is not set", () => {
    delete process.env.STOREFRONT_URL

    expect(() => storefrontUrl("/faq", "us")).toThrow(/STOREFRONT_URL/)
  })

  it.each([1, 2, 3, 4, 5])("adds rating=%i to the review link", (rating) => {
    expect(reviewUrl(TOKEN, "us", rating)).toBe(
      `https://shop.example.com/us/review/payload-token?rating=${rating}`
    )
  })

  it.each([
    ["zero", 0],
    ["six", 6],
    ["negative", -1],
    ["fractional", 3.5],
    ["NaN", Number.NaN],
    ["infinity", Number.POSITIVE_INFINITY],
  ])("omits the rating when it is %s", (_label, rating) => {
    expect(reviewUrl(TOKEN, "us", rating)).toBe(
      "https://shop.example.com/us/review/payload-token"
    )
  })

  it("omits the rating when none is given", () => {
    expect(reviewUrl(TOKEN, "us")).not.toContain("rating")
  })

  it("URL-encodes characters in the token that are not URL safe", () => {
    expect(reviewUrl("a b/c", "us")).toBe("https://shop.example.com/us/review/a%20b%2Fc")
  })
})
