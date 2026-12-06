/**
 * Maps a product's catalog metadata to the storefront brewing guide page for
 * its grade. This mirrors selectMethods in
 * apps/storefront/src/lib/preparation/methods.ts (the storefront registry) and
 * must stay in sync with it. It is duplicated on purpose: the backend never
 * imports from the storefront.
 */

export type BrewMethodSlug =
  | "usucha"
  | "koicha"
  | "iced-matcha"
  | "matcha-latte"
  | "hojicha-latte"

const USE_TO_METHOD: Record<string, BrewMethodSlug> = {
  usucha: "usucha",
  koicha: "koicha",
  latte: "matcha-latte",
}

/** `use` is an array of strings in the seed; tolerate a JSON or comma string. */
function useList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === "string")
  }
  if (typeof value !== "string") {
    return []
  }
  const trimmed = value.trim()
  if (trimmed.startsWith("[")) {
    try {
      return useList(JSON.parse(trimmed))
    } catch {
      return []
    }
  }
  return trimmed
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export function brewMethodFor(
  metadata: Record<string, unknown> | null | undefined
): BrewMethodSlug | null {
  switch (metadata?.kind) {
    case "hojicha":
      return "hojicha-latte"
    case "matcha": {
      for (const use of useList(metadata.use)) {
        const method = USE_TO_METHOD[use]
        if (method) {
          return method
        }
      }
      return "usucha"
    }
    default:
      return null
  }
}

/** `/brew/<method>` for a grade, or the `/brew` hub when no method applies. */
export function brewGuidePath(
  metadata: Record<string, unknown> | null | undefined
): string {
  const method = brewMethodFor(metadata)
  return method ? `/brew/${method}` : "/brew"
}
