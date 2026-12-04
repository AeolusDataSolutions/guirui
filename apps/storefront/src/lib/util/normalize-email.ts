/**
 * The form a cart email is saved in: trimmed and lowercased. Medusa compares
 * and stores emails exactly as given, so one-use-per-email promotion budgets
 * only hold when every cart email is written the same way. A missing or blank
 * value gives undefined, so the cart's email is left unset rather than "".
 */
export function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined
  }
  const email = value.trim().toLowerCase()
  return email || undefined
}
