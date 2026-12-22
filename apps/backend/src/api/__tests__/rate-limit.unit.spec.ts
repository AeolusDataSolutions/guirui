import { rateLimitMiddleware } from "../middlewares"

type MockState = {
  statusCode?: number
  body?: unknown
  headers: Record<string, string>
}

function signup(ip: string, method = "POST", path = "/store/newsletter") {
  const state: MockState = { headers: {} }
  const res = {
    setHeader: (name: string, value: string) => {
      state.headers[name.toLowerCase()] = String(value)
    },
    status: (code: number) => {
      state.statusCode = code
      return {
        json: (body: unknown) => {
          state.body = body
        },
      }
    },
  }
  const next = jest.fn()
  const req = {
    method,
    originalUrl: path,
    url: path,
    headers: { "cf-connecting-ip": ip },
    ip: "127.0.0.1",
  }

  rateLimitMiddleware(
    req as unknown as Parameters<typeof rateLimitMiddleware>[0],
    res as unknown as Parameters<typeof rateLimitMiddleware>[1],
    next as unknown as Parameters<typeof rateLimitMiddleware>[2]
  )

  return { state, next }
}

describe("newsletter per-IP rate limit", () => {
  it("allows five signups and rejects the sixth with 429 and Retry-After", () => {
    const ip = "198.51.100.10"

    for (let i = 1; i <= 5; i += 1) {
      const { state, next } = signup(ip)
      expect(next).toHaveBeenCalledTimes(1)
      expect(state.statusCode).toBeUndefined()
      expect(state.headers["retry-after"]).toBeUndefined()
    }

    const { state, next } = signup(ip)

    expect(next).not.toHaveBeenCalled()
    expect(state.statusCode).toBe(429)
    expect(state.body).toEqual({
      type: "rate_limit",
      message: "Too many newsletter signups. Try again later.",
    })

    const retryAfter = Number(state.headers["retry-after"])
    expect(Number.isInteger(retryAfter)).toBe(true)
    expect(retryAfter).toBeGreaterThan(0)
    expect(retryAfter).toBeLessThanOrEqual(15 * 60)
  })

  it("keeps separate buckets per client IP", () => {
    for (let i = 0; i < 5; i += 1) {
      expect(signup("198.51.100.20").next).toHaveBeenCalledTimes(1)
    }
    expect(signup("198.51.100.20").state.statusCode).toBe(429)

    const other = signup("198.51.100.21")
    expect(other.next).toHaveBeenCalledTimes(1)
    expect(other.state.statusCode).toBeUndefined()
  })

  it("does not count non-POST methods or other routes", () => {
    const ip = "198.51.100.30"

    for (let i = 0; i < 10; i += 1) {
      expect(signup(ip, "GET").next).toHaveBeenCalledTimes(1)
      expect(signup(ip, "POST", "/store/cafe-inquiry").next).toHaveBeenCalledTimes(1)
    }
  })

  it("leaves the authentication limiter intact", () => {
    const ip = "198.51.100.40"

    for (let i = 0; i < 5; i += 1) {
      expect(signup(ip, "POST", "/auth/user/login").state.statusCode).toBeUndefined()
    }

    const { state, next } = signup(ip, "POST", "/auth/user/login")
    expect(next).not.toHaveBeenCalled()
    expect(state.statusCode).toBe(429)
    expect(state.body).toEqual({
      type: "rate_limit",
      message: "Too many authentication attempts. Try again later.",
    })
  })

  it("starts a fresh window after fifteen minutes", () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))

    try {
      const ip = "198.51.100.50"

      for (let i = 0; i < 5; i += 1) {
        expect(signup(ip).next).toHaveBeenCalledTimes(1)
      }
      expect(signup(ip).state.statusCode).toBe(429)

      jest.setSystemTime(new Date("2026-01-01T00:15:01.000Z"))
      const afterWindow = signup(ip)
      expect(afterWindow.next).toHaveBeenCalledTimes(1)
      expect(afterWindow.state.statusCode).toBeUndefined()
    } finally {
      jest.useRealTimers()
    }
  })
})

describe("order transfer request per-IP rate limit", () => {
  it("allows five requests and rejects the sixth with 429, without touching other routes", () => {
    const ip = "198.51.100.30"
    const path = "/store/orders/transfer-request"

    for (let i = 1; i <= 5; i += 1) {
      const { state, next } = signup(ip, "POST", path)
      expect(next).toHaveBeenCalledTimes(1)
      expect(state.statusCode).toBeUndefined()
    }

    const { state, next } = signup(ip, "POST", path)
    expect(next).not.toHaveBeenCalled()
    expect(state.statusCode).toBe(429)
    expect(state.body).toEqual({
      type: "rate_limit",
      message: "Too many transfer requests. Try again later.",
    })

    const other = signup(ip, "POST", "/store/customers/me/claim-order")
    expect(other.next).toHaveBeenCalledTimes(1)
  })
})

describe("outreach token routes", () => {
  it("caps token guesses on the auth window (20 per 15 minutes per client)", () => {
    const ip = "198.51.100.77"

    for (let i = 0; i < 20; i += 1) {
      expect(signup(ip, "POST", "/outreach/cafe-offers").state.statusCode).toBeUndefined()
    }

    const { state, next } = signup(ip, "GET", "/OUTREACH/cafe-offers?external_id=x")
    expect(next).not.toHaveBeenCalled()
    expect(state.statusCode).toBe(429)
  })
})
