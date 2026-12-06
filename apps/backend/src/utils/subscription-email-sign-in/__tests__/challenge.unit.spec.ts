import type { ILockingModule } from "@medusajs/framework/types"
import {
  SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS,
  SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS,
  SUBSCRIPTION_SIGN_IN_SEND_LIMIT,
  SUBSCRIPTION_SIGN_IN_SEND_WINDOW_MS,
  SubscriptionSignInChallengeStore,
} from "../challenge"
import { subscriptionSignInCodeDigest } from "../crypto"
import { SubscriptionSignInUnavailableError } from "../errors"

class FakeCache {
  readonly entries = new Map<string, { value: unknown; ttl?: number }>()
  failGet = false
  failSet = false

  async get<T>(key: string): Promise<T | null> {
    if (this.failGet) throw new Error("cache down")
    const entry = this.entries.get(key)
    return entry ? (entry.value as T) : null
  }

  async set(key: string, value: unknown, ttl?: number): Promise<void> {
    if (this.failSet) throw new Error("cache down")
    this.entries.set(key, { value: JSON.parse(JSON.stringify(value)), ttl })
  }


  entryWith(fragment: string) {
    return [...this.entries.entries()].find(([key]) => key.includes(fragment))
  }
}

function fakeLocking(): Pick<ILockingModule, "execute"> {
  return {
    execute: async <T>(
      _keys: string | string[],
      job: () => Promise<T>,
    ): Promise<T> => job(),
  }
}

function setup(
  options: {
    now?: () => number
    codes?: string[]
    cache?: FakeCache
    locking?: Pick<ILockingModule, "execute">
    secret?: string
  } = {},
) {
  const cache = options.cache ?? new FakeCache()
  const locking = options.locking ?? fakeLocking()
  const codes = [...(options.codes ?? [])]
  let codeIndex = 0
  const secret = options.secret ?? "test-jwt-secret"

  const store = new SubscriptionSignInChallengeStore({
    cache,
    locking,
    secret,
    now: options.now,
    generateCode: () => codes[codeIndex++] ?? String(100000 + codeIndex),
  })

  const consume = (email: string, code: string) =>
    store.consume(email, subscriptionSignInCodeDigest(secret, email, code))

  return { store, cache, locking, consume }
}

describe("SubscriptionSignInChallengeStore", () => {
  it("stores only a keyed digest with a ten-minute challenge TTL", async () => {
    const now = 1_700_000_000_000
    const { store, cache } = setup({
      now: () => now,
      codes: ["123456"],
    })

    await expect(store.issue("Buyer@Example.com")).resolves.toEqual({
      issued: true,
      code: "123456",
    })

    const challenge = cache.entryWith(":challenge:")
    expect(challenge).toBeDefined()
    expect(challenge?.[1].ttl).toBe(SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS)

    const record = challenge?.[1].value as Record<string, unknown>
    expect(Object.keys(record).sort()).toEqual([
      "attempts",
      "digest",
      "expiresAt",
      "version",
    ])
    expect(record.digest).not.toBe("123456")
    expect(record.digest).toMatch(/^[a-f0-9]{64}$/)
    expect(record.expiresAt).toBe(now + SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS * 1000)
    expect(record.attempts).toBe(0)
  })

  it("uses a keyed digest so the same code differs by address and secret", async () => {
    const first = setup({ codes: ["123456", "123456"] })
    const second = setup({ codes: ["123456"], secret: "another-jwt-secret" })

    await first.store.issue("one@example.com")
    await first.store.issue("two@example.com")
    await second.store.issue("one@example.com")

    const firstEntries = [...first.cache.entries.entries()].filter(([key]) =>
      key.includes(":challenge:"),
    )
    const secondEntry = second.cache.entryWith(":challenge:")

    expect(firstEntries).toHaveLength(2)
    expect(
      (firstEntries[0][1].value as { digest: string }).digest,
    ).not.toBe((firstEntries[1][1].value as { digest: string }).digest)
    expect(
      (firstEntries[0][1].value as { digest: string }).digest,
    ).not.toBe((secondEntry?.[1].value as { digest: string }).digest)
  })

  it("invalidates the previous code when a new one is issued", async () => {
    const { store, consume } = setup({ codes: ["111111", "222222"] })

    await store.issue("buyer@example.com")
    await store.issue("buyer@example.com")

    await expect(consume("buyer@example.com", "111111")).resolves.toEqual({
      verified: false,
    })
    await expect(consume("buyer@example.com", "222222")).resolves.toEqual({
      verified: true,
    })
  })

  it("consumes a correct code exactly once", async () => {
    const { store, consume } = setup({ codes: ["123456"] })
    await store.issue("buyer@example.com")

    await expect(consume("buyer@example.com", "123456")).resolves.toEqual({
      verified: true,
    })
    await expect(consume("buyer@example.com", "123456")).resolves.toEqual({
      verified: false,
    })
  })

  it("accepts a code just before the ten-minute expiry and rejects it at expiry", async () => {
    const clock = { now: 1_700_000_000_000 }

    const before = setup({ now: () => clock.now, codes: ["123456"] })
    await before.store.issue("before@example.com")
    clock.now += SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS * 1000 - 1
    await expect(
      before.consume("before@example.com", "123456"),
    ).resolves.toEqual({ verified: true })

    clock.now = 1_700_000_000_000
    const at = setup({ now: () => clock.now, codes: ["654321"] })
    await at.store.issue("at@example.com")
    clock.now += SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS * 1000
    await expect(
      at.consume("at@example.com", "654321"),
    ).resolves.toEqual({ verified: false })
  })

  it("allows five sends per address per fifteen minutes", async () => {
    const clock = { now: 1_700_000_000_000 }
    const { store, cache } = setup({
      now: () => clock.now,
      codes: ["111111", "222222", "333333", "444444", "555555", "666666"],
    })

    for (let index = 0; index < SUBSCRIPTION_SIGN_IN_SEND_LIMIT; index += 1) {
      await expect(store.issue("buyer@example.com")).resolves.toEqual({
        issued: true,
        code: String(index + 1).repeat(6),
      })
    }

    expect(cache.entryWith(":sends:")?.[1].ttl).toBe(
      SUBSCRIPTION_SIGN_IN_SEND_WINDOW_MS / 1000,
    )
    await expect(store.issue("buyer@example.com")).resolves.toEqual({
      issued: false,
    })

    clock.now += SUBSCRIPTION_SIGN_IN_SEND_WINDOW_MS + 1
    await expect(store.issue("buyer@example.com")).resolves.toEqual({
      issued: true,
      code: "666666",
    })
  })

  it("invalidates the challenge after five wrong guesses", async () => {
    const { store, consume } = setup({ codes: ["123456"] })
    await store.issue("buyer@example.com")

    for (let attempt = 0; attempt < SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS; attempt += 1) {
      await expect(
        consume("buyer@example.com", String(attempt).padStart(6, "0")),
      ).resolves.toEqual({ verified: false })
    }

    await expect(consume("buyer@example.com", "123456")).resolves.toEqual({
      verified: false,
    })
  })

  it("fails closed when the cache is unavailable", async () => {
    const cache = new FakeCache()
    const { store, consume } = setup({ cache, codes: ["123456"] })

    cache.failSet = true
    await expect(store.issue("buyer@example.com")).rejects.toBeInstanceOf(
      SubscriptionSignInUnavailableError,
    )

    cache.failSet = false
    cache.failGet = true
    await expect(
      consume("buyer@example.com", "123456"),
    ).rejects.toBeInstanceOf(SubscriptionSignInUnavailableError)
  })

  it("fails closed when the consumed challenge cannot be invalidated", async () => {
    const cache = new FakeCache()
    const { store, consume } = setup({ cache, codes: ["123456"] })
    await store.issue("buyer@example.com")

    cache.failSet = true
    await expect(
      consume("buyer@example.com", "123456"),
    ).rejects.toBeInstanceOf(SubscriptionSignInUnavailableError)
  })

  it("keeps failed guesses in the address budget when a code is reissued", async () => {
    const { store, consume } = setup({ codes: ["111111", "222222"] })
    await store.issue("buyer@example.com")

    for (let attempt = 0; attempt < SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS - 1; attempt += 1) {
      await consume("buyer@example.com", "999999")
    }

    await expect(store.issue("buyer@example.com")).resolves.toEqual({ issued: true, code: "222222" })
    await expect(consume("buyer@example.com", "999999")).resolves.toEqual({ verified: false })
    await expect(consume("buyer@example.com", "222222")).resolves.toEqual({ verified: false })
    await expect(store.issue("buyer@example.com")).resolves.toEqual({ issued: false })
  })

  it("fails closed when the lock cannot be acquired", async () => {
    const locking = {
      execute: async () => {
        throw new Error("redis unavailable")
      },
    } as Pick<ILockingModule, "execute">
    const { store } = setup({ locking })

    await expect(store.issue("buyer@example.com")).rejects.toBeInstanceOf(
      SubscriptionSignInUnavailableError,
    )
  })
})
