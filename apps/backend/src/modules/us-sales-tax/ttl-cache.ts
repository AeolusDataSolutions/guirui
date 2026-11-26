export type TtlCacheOptions = {
  ttlMs: number
  maxEntries: number
  /** Injectable clock for tests. Defaults to Date.now. */
  now?: () => number
}

type Entry<V> = { value: V; expiresAt: number }

/**
 * Small in-memory cache. Caches successful results for `ttlMs`, shares one
 * in-flight computation between concurrent callers of the same key, never
 * caches a rejection, and evicts the oldest entry beyond `maxEntries`.
 */
export class TtlCache<V> {
  private readonly ttlMs: number
  private readonly maxEntries: number
  private readonly now: () => number
  private readonly entries = new Map<string, Entry<V>>()
  private readonly inFlight = new Map<string, Promise<V>>()

  constructor({ ttlMs, maxEntries, now = Date.now }: TtlCacheOptions) {
    this.ttlMs = ttlMs
    this.maxEntries = maxEntries
    this.now = now
  }

  async getOrCompute(key: string, compute: () => Promise<V>): Promise<V> {
    const cached = this.entries.get(key)
    if (cached) {
      if (this.now() < cached.expiresAt) {
        return cached.value
      }
      this.entries.delete(key)
    }

    const pending = this.inFlight.get(key)
    if (pending) {
      return pending
    }

    const promise = compute().then(
      (value) => {
        this.inFlight.delete(key)
        this.store(key, value)
        return value
      },
      (error: unknown) => {
        this.inFlight.delete(key)
        throw error
      }
    )
    this.inFlight.set(key, promise)
    return promise
  }

  private store(key: string, value: V): void {
    this.entries.delete(key)
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs })

    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next()
      if (oldest.done) {
        break
      }
      this.entries.delete(oldest.value)
    }
  }
}
