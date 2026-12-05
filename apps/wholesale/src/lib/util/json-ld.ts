/** Serializes JSON-LD for a `<script>` tag without allowing `</script>` breakouts. */
export const toJsonLd = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, "\\u003c")

export const parseSameAsEnv = (raw?: string): string[] =>
  (raw ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)

export const buildSameAs = (
  candidates: readonly (string | null | undefined)[],
  selfOrigin?: string
): string[] => {
  let excludedOrigin: string | undefined
  if (selfOrigin) {
    try {
      excludedOrigin = new URL(selfOrigin).origin
    } catch {
      excludedOrigin = undefined
    }
  }

  const seen = new Set<string>()
  const result: string[] = []

  for (const candidate of candidates) {
    if (!candidate) continue
    let parsed: URL
    try {
      parsed = new URL(candidate.trim())
    } catch {
      continue
    }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      continue
    }
    if (excludedOrigin && parsed.origin === excludedOrigin) {
      continue
    }
    const normalized =
      parsed.pathname === "/" && !parsed.search && !parsed.hash
        ? parsed.origin
        : parsed.href
    if (seen.has(normalized)) continue
    seen.add(normalized)
    result.push(normalized)
  }

  return result
}

export const buildWholesaleOrganizationJsonLd = ({
  origin,
  name,
  legalName,
  email,
  sameAs = [],
}: {
  origin: string
  name: string
  legalName?: string
  email?: string
  sameAs?: readonly string[]
}) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name,
  url: origin,
  ...(legalName ? { legalName } : {}),
  ...(email ? { email } : {}),
  ...(sameAs.length > 0 ? { sameAs: [...sameAs] } : {}),
})
