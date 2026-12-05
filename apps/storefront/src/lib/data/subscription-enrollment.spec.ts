import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
import { isSubscriptionEnrollmentEnabled } from "./subscription-enrollment"

afterEach(() => vi.unstubAllEnvs())

describe("new subscription enrollment", () => {
  it("requires both switches and an explicitly allowed country", () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "true")
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED", "true")
    vi.stubEnv("SUBSCRIPTION_ENROLLMENT_COUNTRIES", "us, CA")
    expect(isSubscriptionEnrollmentEnabled("US")).toBe(true)
    expect(isSubscriptionEnrollmentEnabled("ca")).toBe(true)
    expect(isSubscriptionEnrollmentEnabled("au")).toBe(false)
    expect(isSubscriptionEnrollmentEnabled(null)).toBe(false)
    vi.stubEnv("SUBSCRIPTION_ENROLLMENT_COUNTRIES", "")
    expect(isSubscriptionEnrollmentEnabled("us")).toBe(false)
    vi.stubEnv("SUBSCRIPTION_ENROLLMENT_COUNTRIES", "us")
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED", "false")
    expect(isSubscriptionEnrollmentEnabled("us")).toBe(false)
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED", "true")
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "false")
    expect(isSubscriptionEnrollmentEnabled("us")).toBe(false)
  })
})
