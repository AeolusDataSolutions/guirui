import { SubscriptionSignInRejectedError } from "./errors"

/** Emails are compared case-insensitively after trimming. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Escape LIKE wildcards so an email is matched literally by ILIKE. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&")
}

/**
 * Keep only rows whose email is exactly the requested address once both are
 * normalized. The ILIKE query narrows the candidates; this comparison is what
 * decides ownership, so wildcard-only matches never count.
 */
export function exactNormalizedMatches<T>(
  rows: T[],
  emailOf: (row: T) => string | null | undefined,
  email: string,
): T[] {
  const normalized = normalizeEmail(email)

  return rows.filter((row) => {
    const candidate = emailOf(row)
    return typeof candidate === "string" && normalizeEmail(candidate) === normalized
  })
}

/**
 * A single customer or auth identity may own an address. More than one match
 * is ambiguous and must fail generically rather than pick a winner.
 */
export function singleExactEmailMatch<T>(
  rows: T[],
  emailOf: (row: T) => string | null | undefined,
  email: string,
): T | undefined {
  const matches = exactNormalizedMatches(rows, emailOf, email)

  if (matches.length > 1) {
    throw new SubscriptionSignInRejectedError()
  }

  return matches[0]
}
