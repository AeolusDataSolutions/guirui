import { TtlCache } from "../ttl-cache"

function makeCache(overrides: { ttlMs?: number; maxEntries?: number } = {}) {
  const clock = { now: 1_000 }
  const cache = new TtlCache<string>({
    ttlMs: overrides.ttlMs ?? 1_000,
    maxEntries: overrides.maxEntries ?? 10,
    now: () => clock.now,
  })
  return { cache, clock }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe("TtlCache", () => {
  it("computes once and serves later calls from the cache", async () => {
    const { cache } = makeCache()
    const compute = jest.fn(async () => "value")

    expect(await cache.getOrCompute("k", compute)).toBe("value")
    expect(await cache.getOrCompute("k", compute)).toBe("value")
    expect(compute).toHaveBeenCalledTimes(1)
  })

  it("keeps separate entries per key", async () => {
    const { cache } = makeCache()
    const compute = jest.fn(async () => "x")

    await cache.getOrCompute("a", compute)
    await cache.getOrCompute("b", compute)
    expect(compute).toHaveBeenCalledTimes(2)
  })

  it("recomputes once the entry has expired", async () => {
    const { cache, clock } = makeCache({ ttlMs: 1_000 })
    const compute = jest.fn().mockResolvedValueOnce("old").mockResolvedValueOnce("new")

    expect(await cache.getOrCompute("k", compute)).toBe("old")

    clock.now += 999
    expect(await cache.getOrCompute("k", compute)).toBe("old")

    clock.now += 1
    expect(await cache.getOrCompute("k", compute)).toBe("new")
    expect(compute).toHaveBeenCalledTimes(2)
  })

  it("dedupes concurrent computations for the same key", async () => {
    const { cache } = makeCache()
    const gate = deferred<string>()
    const compute = jest.fn(() => gate.promise)

    const first = cache.getOrCompute("k", compute)
    const second = cache.getOrCompute("k", compute)
    gate.resolve("shared")

    expect(await first).toBe("shared")
    expect(await second).toBe("shared")
    expect(compute).toHaveBeenCalledTimes(1)
  })

  it("does not cache a rejection and lets the next call retry", async () => {
    const { cache } = makeCache()
    const compute = jest
      .fn<Promise<string>, []>()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("recovered")

    await expect(cache.getOrCompute("k", compute)).rejects.toThrow("boom")
    expect(await cache.getOrCompute("k", compute)).toBe("recovered")
    expect(compute).toHaveBeenCalledTimes(2)
  })

  it("rejects every concurrent caller of a failing computation", async () => {
    const { cache } = makeCache()
    const gate = deferred<string>()
    const compute = jest.fn(() => gate.promise)

    const first = cache.getOrCompute("k", compute)
    const second = cache.getOrCompute("k", compute)
    gate.reject(new Error("down"))

    await expect(first).rejects.toThrow("down")
    await expect(second).rejects.toThrow("down")
    expect(compute).toHaveBeenCalledTimes(1)
  })

  it("evicts the oldest entry when over maxEntries", async () => {
    const { cache } = makeCache({ maxEntries: 2 })
    const compute = jest.fn(async () => "x")

    await cache.getOrCompute("a", compute)
    await cache.getOrCompute("b", compute)
    await cache.getOrCompute("c", compute)
    expect(compute).toHaveBeenCalledTimes(3)

    // b and c survive, a was evicted.
    await cache.getOrCompute("b", compute)
    await cache.getOrCompute("c", compute)
    expect(compute).toHaveBeenCalledTimes(3)

    await cache.getOrCompute("a", compute)
    expect(compute).toHaveBeenCalledTimes(4)
  })
})
