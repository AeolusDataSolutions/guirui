import type { ICacheService, ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import {
  SubscriptionSignInRejectedError,
  SubscriptionSignInUnavailableError,
} from "./errors"

/**
 * The feature must be backed by Redis for cross-process budget and replay
 * protection. An in-memory cache or lock is never a silent fallback.
 */
export function assertSubscriptionSignInSharedState(): void {
  if (!process.env.REDIS_URL?.trim()) {
    throw new SubscriptionSignInUnavailableError()
  }
}

export function resolveSubscriptionSignInCache(
  container: MedusaContainer,
): ICacheService {
  assertSubscriptionSignInSharedState()

  try {
    const cache = container.resolve<ICacheService>(Modules.CACHE)
    if (!cache) {
      throw new SubscriptionSignInUnavailableError()
    }
    return cache
  } catch (error) {
    if (error instanceof SubscriptionSignInUnavailableError) {
      throw error
    }
    throw new SubscriptionSignInUnavailableError()
  }
}

export function resolveSubscriptionSignInLocking(
  container: MedusaContainer,
): ILockingModule {
  assertSubscriptionSignInSharedState()

  try {
    const locking = container.resolve<ILockingModule>(Modules.LOCKING)
    if (!locking) {
      throw new SubscriptionSignInUnavailableError()
    }
    return locking
  } catch (error) {
    if (error instanceof SubscriptionSignInUnavailableError) {
      throw error
    }
    throw new SubscriptionSignInUnavailableError()
  }
}

/**
 * Serializes a read-modify-write across processes. Rejections raised by the
 * job are preserved; anything else is a hard shared-state failure.
 */
export async function runWithSubscriptionSignInLock<T>(
  locking: Pick<ILockingModule, "execute">,
  key: string,
  job: () => Promise<T>,
): Promise<T> {
  try {
    return await locking.execute(key, job, { timeout: 5, expire: 10 })
  } catch (error) {
    if (
      error instanceof SubscriptionSignInUnavailableError ||
      error instanceof SubscriptionSignInRejectedError
    ) {
      throw error
    }

    throw new SubscriptionSignInUnavailableError()
  }
}
