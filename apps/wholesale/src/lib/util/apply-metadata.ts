/** Robots directive for the application page. Pure so tests can import it. */
export function resolveApplyRobots({
  isOutreachAlias,
  isStaging,
}: {
  isOutreachAlias: boolean
  isStaging: boolean
}): { index: false; follow: boolean } | undefined {
  if (isStaging) return { index: false, follow: false }
  if (isOutreachAlias) return { index: false, follow: true }
  return undefined
}

/** Canonical and hreflang links. An alias declares the regional page as canonical. */
export function buildApplyAlternates({
  origin,
  countryCode,
  countryCodes,
  defaultCountry,
}: {
  origin: string
  countryCode: string
  countryCodes: string[]
  defaultCountry: string
}) {
  return {
    canonical: `${origin}/${countryCode}/apply`,
    languages: {
      ...Object.fromEntries(
        countryCodes.map((code) => [
          `en-${code.toUpperCase()}`,
          `${origin}/${code}/apply`,
        ])
      ),
      "x-default": `${origin}/${defaultCountry}/apply`,
    },
  }
}
