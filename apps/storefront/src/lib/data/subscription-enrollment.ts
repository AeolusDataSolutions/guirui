import "server-only"

import { isSubscriptionsEnabled } from "@lib/util/subscriptions"

/** Both switches and an explicit market allowlist are required for new sales. */
export function isSubscriptionEnrollmentEnabled(country: string | null | undefined): boolean {
  if (!isSubscriptionsEnabled() || process.env.NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED !== "true" || !country) return false
  const normalized = country.trim().toLowerCase()
  return /^[a-z]{2}$/.test(normalized) && (process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .some((value) => /^[a-z]{2}$/.test(value) && value === normalized)
}
