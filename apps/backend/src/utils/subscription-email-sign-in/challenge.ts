import type { ICacheService, ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import {
  generateSubscriptionSignInCode,
  resolveSubscriptionSignInSecret,
  subscriptionSignInCodeDigest,
  subscriptionSignInDigestMatches,
  subscriptionSignInEmailKey,
} from "./crypto"
import {
  resolveSubscriptionSignInCache,
  resolveSubscriptionSignInLocking,
  runWithSubscriptionSignInLock,
} from "./dependencies"
import { normalizeEmail } from "./email"
import { SubscriptionSignInUnavailableError } from "./errors"

export const SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS = 10 * 60
export const SUBSCRIPTION_SIGN_IN_CODE_TTL_MS =
  SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS * 1000
export const SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS = 5
export const SUBSCRIPTION_SIGN_IN_SEND_LIMIT = 5
export const SUBSCRIPTION_SIGN_IN_SEND_WINDOW_MS = 15 * 60 * 1000

const CHALLENGE_KEY_PREFIX = "subscription-sign-in:challenge"
const SEND_KEY_PREFIX = "subscription-sign-in:sends"
const LOCK_KEY_PREFIX = "subscription-sign-in:lock"

type ChallengeRecord = {
  version: 1
  digest: string
  attempts: number
  expiresAt: number
}

type SendRecord = {
  count: number
  failedAttempts: number
  resetAt: number
}

export type SubscriptionSignInChallenge =
  | { issued: true; code: string }
  | { issued: false }

export type SubscriptionSignInVerification =
  | { verified: true }
  | { verified: false }

export type SubscriptionSignInChallengeDependencies = {
  cache: Pick<ICacheService, "get" | "set">
  locking: Pick<ILockingModule, "execute">
  secret: string
  now?: () => number
  generateCode?: () => string
}

function secondsUntil(deadline: number, now: number): number {
  return Math.max(1, Math.ceil((deadline - now) / 1000))
}

function isChallengeRecord(value: unknown): value is ChallengeRecord {
  if (!value || typeof value !== "object") {
    return false
  }

  const record = value as Partial<ChallengeRecord>
  return (
    record.version === 1 &&
    typeof record.digest === "string" &&
    typeof record.attempts === "number" &&
    Number.isInteger(record.attempts) &&
    record.attempts >= 0 &&
    typeof record.expiresAt === "number"
  )
}

/**
 * Challenge state is kept in the Redis cache and every mutation runs under the
 * shared Redis lock, so the send budget and the one-time consume are atomic
 * across server and worker processes.
 *
 * The raw code is only ever a local value inside issue()/the caller. Redis
 * holds a keyed HMAC digest, the expiry and the attempt counter.
 */
export class SubscriptionSignInChallengeStore {
  private readonly cache: SubscriptionSignInChallengeDependencies["cache"]
  private readonly locking: SubscriptionSignInChallengeDependencies["locking"]
  private readonly secret: string
  private readonly now: () => number
  private readonly generateCode: () => string

  constructor(dependencies: SubscriptionSignInChallengeDependencies) {
    this.cache = dependencies.cache
    this.locking = dependencies.locking
    this.secret = dependencies.secret
    this.now = dependencies.now ?? Date.now
    this.generateCode =
      dependencies.generateCode ?? generateSubscriptionSignInCode
  }

  async issue(email: string): Promise<SubscriptionSignInChallenge> {
    const normalized = normalizeEmail(email)
    const emailKey = subscriptionSignInEmailKey(this.secret, normalized)

    return runWithSubscriptionSignInLock(
      this.locking,
      `${LOCK_KEY_PREFIX}:${emailKey}`,
      async () => {
        const now = this.now()
        const sendKey = `${SEND_KEY_PREFIX}:${emailKey}`
        const storedSends = await this.cache.get<SendRecord>(sendKey)
        const activeSends =
          storedSends && storedSends.resetAt > now ? storedSends : undefined

        // The budget is per address and shared by every process. A limited
        // request does not replace the previous (still valid) challenge.
        if (
          activeSends &&
          (activeSends.count >= SUBSCRIPTION_SIGN_IN_SEND_LIMIT ||
            activeSends.failedAttempts >= SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS)
        ) {
          return { issued: false as const }
        }

        const count = (activeSends?.count ?? 0) + 1
        const resetAt =
          activeSends?.resetAt ?? now + SUBSCRIPTION_SIGN_IN_SEND_WINDOW_MS
        await this.cache.set(
          sendKey,
          { count, failedAttempts: activeSends?.failedAttempts ?? 0, resetAt } satisfies SendRecord,
          secondsUntil(resetAt, now),
        )

        const code = this.generateCode()
        const record: ChallengeRecord = {
          version: 1,
          digest: subscriptionSignInCodeDigest(this.secret, normalized, code),
          attempts: 0,
          expiresAt: now + SUBSCRIPTION_SIGN_IN_CODE_TTL_MS,
        }
        // Overwriting the key is what invalidates the previous code.
        await this.cache.set(
          `${CHALLENGE_KEY_PREFIX}:${emailKey}`,
          record,
          SUBSCRIPTION_SIGN_IN_CODE_TTL_SECONDS,
        )

        return { issued: true as const, code }
      },
    )
  }

  /**
   * Reads, compares and consumes the challenge under one lock. A successful
   * Redis write replaces the digest before any caller can receive a session.
   */
  async consume(
    email: string,
    digest: string,
  ): Promise<SubscriptionSignInVerification> {
    const normalized = normalizeEmail(email)
    const emailKey = subscriptionSignInEmailKey(this.secret, normalized)
    const challengeKey = `${CHALLENGE_KEY_PREFIX}:${emailKey}`
    const sendKey = `${SEND_KEY_PREFIX}:${emailKey}`

    return runWithSubscriptionSignInLock(
      this.locking,
      `${LOCK_KEY_PREFIX}:${emailKey}`,
      async () => {
        const now = this.now()
        const stored = await this.cache.get<unknown>(challengeKey)

        if (!isChallengeRecord(stored) || stored.expiresAt <= now) {
          return { verified: false as const }
        }

        const storedSends = await this.cache.get<SendRecord>(sendKey)
        const activeSends =
          storedSends && storedSends.resetAt > now ? storedSends : undefined
        const failedAttempts = activeSends?.failedAttempts ?? 0
        if (failedAttempts >= SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS) {
          return { verified: false as const }
        }

        if (subscriptionSignInDigestMatches(digest, stored.digest)) {
          await this.cache.set(challengeKey, null, 1)
          return { verified: true as const }
        }

        const resetAt = activeSends?.resetAt ?? now + SUBSCRIPTION_SIGN_IN_SEND_WINDOW_MS
        await this.cache.set(sendKey, {
          count: activeSends?.count ?? 0,
          failedAttempts: failedAttempts + 1,
          resetAt,
        } satisfies SendRecord, secondsUntil(resetAt, now))

        const attempts = stored.attempts + 1
        if (attempts >= SUBSCRIPTION_SIGN_IN_MAX_ATTEMPTS) {
          await this.cache.set(challengeKey, null, 1)
        } else {
          await this.cache.set(
            challengeKey,
            { ...stored, attempts } satisfies ChallengeRecord,
            secondsUntil(stored.expiresAt, now),
          )
        }

        return { verified: false as const }
      },
    )
  }
}

export function createSubscriptionSignInChallengeStore(
  container: MedusaContainer,
): SubscriptionSignInChallengeStore {
  const cache = resolveSubscriptionSignInCache(container)
  const locking = resolveSubscriptionSignInLocking(container)
  const secret = resolveSubscriptionSignInSecret(container)

  if (!secret) {
    throw new SubscriptionSignInUnavailableError()
  }

  return new SubscriptionSignInChallengeStore({ cache, locking, secret })
}
