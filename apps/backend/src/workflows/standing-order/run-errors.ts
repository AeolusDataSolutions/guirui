const MAX_LENGTH = 300

/**
 * An error as text that is safe to store and log: no API keys, no long digit
 * runs such as a card number, and not endless.
 */
export function describeError(error: unknown): string {
  const message = error instanceof Error ? error.message : String((error as any)?.message ?? error)
  return message
    .replace(/\b(sk|rk|pk|whsec)_\w+/g, "[key]")
    .replace(/\b(?:\d[ -]?){11,}\d\b/g, "[number]")
    .slice(0, MAX_LENGTH)
}
