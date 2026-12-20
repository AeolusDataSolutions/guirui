// First-party landing attribution (UTMs, click IDs, external referrer, landing
// path, ambassador ref). Pure and Edge-safe so proxy and client code share it.

export const ATTRIBUTION_COOKIE = "_guirui_attr"
const MAX_COOKIE_BYTES = 2048
const MAX_PATH_LENGTH = 160
const MAX_UTM_LENGTH = 100
const MAX_CLICK_ID_LENGTH = 128

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const

const CLICK_ID_KEYS = ["gclid", "fbclid", "ttclid", "msclkid"] as const

const SENSITIVE_QUERY_KEYS = new Set([
  "token",
  "code",
  "email",
  "key",
  "secret",
  "password",
  "client_secret",
  "invite",
  "offer",
])

const REF_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/

// Branded cafe outreach short links. The channel comes from the path only.
export const OUTREACH_ALIAS_HEADER = "x-wholesale-outreach-alias"
export const OUTREACH_UTM_SOURCE = "cafe_outreach"

export type OutreachChannel = "email" | "contact_form"
export type OutreachMarket = "us" | "ca"
export type OutreachAlias = {
  market: OutreachMarket
  channel: OutreachChannel
  aliasPath: string
  targetPath: string
  utm_source: typeof OUTREACH_UTM_SOURCE
  utm_medium: OutreachChannel
  /** A café's own offer link (/us|ca/apply/<token>), see LEON-557. */
  offerToken?: string
}

/** A café's own sample-box offer link: 16 base64url characters. */
const OFFER_PATH_PATTERN = /^\/(us|ca)\/apply\/([A-Za-z0-9_-]{16})$/

function outreachAlias(
  market: OutreachMarket,
  channel: OutreachChannel
): OutreachAlias {
  return {
    market,
    channel,
    aliasPath: `/${market}/apply/${channel === "email" ? "e" : "f"}`,
    targetPath: `/${market}/apply`,
    utm_source: OUTREACH_UTM_SOURCE,
    utm_medium: channel,
  }
}

const OUTREACH_APPLY_ALIASES: Readonly<Record<string, OutreachAlias>> =
  Object.freeze({
    "/us/apply/e": outreachAlias("us", "email"),
    "/us/apply/f": outreachAlias("us", "contact_form"),
    "/ca/apply/e": outreachAlias("ca", "email"),
    "/ca/apply/f": outreachAlias("ca", "contact_form"),
  })

/**
 * Exact match on the four whitelisted paths, or a café's own offer link,
 * which opens the same form with the café's details filled in. Offer links go
 * only in emails, so they count as the email channel. Anything else is null.
 */
export function matchOutreachAlias(
  pathname: string | null | undefined
): OutreachAlias | null {
  if (!pathname) return null
  if (Object.prototype.hasOwnProperty.call(OUTREACH_APPLY_ALIASES, pathname)) {
    return OUTREACH_APPLY_ALIASES[pathname]
  }
  const offer = OFFER_PATH_PATTERN.exec(pathname)
  if (!offer) return null
  const market = offer[1] as OutreachMarket
  const token = offer[2]
  return {
    ...outreachAlias(market, "email"),
    aliasPath: pathname,
    targetPath: `/${market}/apply?offer=${token}`,
    offerToken: token,
  }
}

const ALLOWED_ANALYTICS_QUERY_KEYS = new Set<string>([
  ...UTM_KEYS,
  ...CLICK_ID_KEYS,
  "ref",
])

export type AttributionTouch = {
  landing_path: string
  referrer_host?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
  utm_term?: string
  gclid?: string
  fbclid?: string
  ttclid?: string
  msclkid?: string
  ref?: string
  landed_at: string
}

export type LandingAttribution = {
  first_touch: AttributionTouch
  last_touch?: AttributionTouch
}

const TOUCH_COMPARE_KEYS = [
  "referrer_host",
  ...UTM_KEYS,
  ...CLICK_ID_KEYS,
  "ref",
] as const

/** Masks signed capability tokens so private magic links never enter analytics. */
export function redactSensitivePath(pathname: string): string {
  const normalized = pathname || "/"
  const redacted = normalized
    .replace(
      /^(\/[a-z]{2})?\/ambassadors\/(join|status)\/[^/?#]+/i,
      "$1/ambassadors/$2/[redacted]"
    )
    .replace(
      /^(\/[a-z]{2})?\/order\/help\/[^/?#]+/i,
      "$1/order/help/[redacted]"
    )
    .replace(/^(\/[a-z]{2})?\/review\/[^/?#]+/i, "$1/review/[redacted]")
    .replace(/^\/(us|ca)\/apply\/[A-Za-z0-9_-]{16}$/, "/$1/apply/[offer]")
    .replace(
      /^(\/[a-z]{2})?\/order\/([^/]+)\/transfer\/[^/?#]+(\/(?:accept|decline))?/i,
      "$1/order/$2/transfer/[redacted]$3"
    )
  return redacted.slice(0, MAX_PATH_LENGTH)
}

/** Strips sensitive query params and redacts capability tokens from URLs. */
export function sanitizeUrlForAnalytics(rawUrl: string): string {
  if (!rawUrl) return ""
  try {
    const url = new URL(rawUrl, "https://wholesale.guiruimatcha.com")
    url.pathname = redactSensitivePath(url.pathname)
    url.hash = ""
    if (matchOutreachAlias(url.pathname)) {
      // A short link carries no query data into analytics.
      url.search = ""
    } else {
      for (const key of Array.from(url.searchParams.keys())) {
        const lower = key.toLowerCase()
        if (
          SENSITIVE_QUERY_KEYS.has(lower) ||
          !ALLOWED_ANALYTICS_QUERY_KEYS.has(lower)
        ) {
          url.searchParams.delete(key)
        }
      }
    }
    if (rawUrl.startsWith("/")) {
      return `${url.pathname}${url.search}`
    }
    return url.toString()
  } catch {
    return redactSensitivePath(rawUrl.split("?")[0] || "/")
  }
}

function isSelfHost(host: string, currentHost?: string | null): boolean {
  const h = host.toLowerCase()
  if (h === "localhost" || h === "127.0.0.1") return true
  if (h === "guiruimatcha.com" || h.endsWith(".guiruimatcha.com")) {
    return true
  }
  const normalizedCurrent = currentHost?.toLowerCase().split(":")[0]
  return !!normalizedCurrent && h === normalizedCurrent
}

export function extractExternalReferrerHost(
  referer: string | null | undefined,
  currentHost?: string | null
): string | undefined {
  if (!referer) return undefined
  try {
    const parsed = new URL(referer)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined
    }
    const host = parsed.hostname.toLowerCase()
    if (!host || isSelfHost(host, currentHost)) {
      return undefined
    }
    return host.slice(0, MAX_UTM_LENGTH)
  } catch {
    return undefined
  }
}

function capParam(
  params: URLSearchParams,
  key: string,
  maxLen: number
): string | undefined {
  const val = params.get(key)?.trim()
  return val ? val.slice(0, maxLen) : undefined
}

export function extractTouchFromRequest(input: {
  pathname: string
  searchParams: URLSearchParams
  referer?: string | null
  currentHost?: string | null
  now?: Date
}): { touch: AttributionTouch; hasSignal: boolean } {
  const touch: AttributionTouch = {
    landing_path: redactSensitivePath(input.pathname),
    landed_at: (input.now ?? new Date()).toISOString(),
  }

  let hasSignal = false
  const referrerHost = extractExternalReferrerHost(
    input.referer,
    input.currentHost
  )
  if (referrerHost) {
    touch.referrer_host = referrerHost
    hasSignal = true
  }

  // A signed invitation link never counts as an outreach short link.
  const alias = input.searchParams.has("invite")
    ? null
    : matchOutreachAlias(input.pathname)
  if (alias) {
    touch.utm_source = alias.utm_source
    touch.utm_medium = alias.utm_medium
    if (alias.offerToken) touch.utm_content = "offer_link"
    return { touch, hasSignal: true }
  }

  for (const key of UTM_KEYS) {
    const val = capParam(input.searchParams, key, MAX_UTM_LENGTH)
    if (val) {
      touch[key] = val
      hasSignal = true
    }
  }

  for (const key of CLICK_ID_KEYS) {
    const val = capParam(input.searchParams, key, MAX_CLICK_ID_LENGTH)
    if (val) {
      touch[key] = val
      hasSignal = true
    }
  }

  const rawRef = input.searchParams.get("ref")?.trim().toUpperCase()
  if (rawRef && REF_CODE_PATTERN.test(rawRef)) {
    touch.ref = rawRef
    hasSignal = true
  }

  return { touch, hasSignal }
}

function sameTouchSignal(a: AttributionTouch, b: AttributionTouch): boolean {
  return TOUCH_COMPARE_KEYS.every((k) => (a[k] ?? "") === (b[k] ?? ""))
}

export function mergeAttribution(
  existing: LandingAttribution | null,
  incoming: AttributionTouch,
  hasSignal: boolean
): { next: LandingAttribution; changed: boolean } {
  if (!existing) {
    return { next: { first_touch: incoming }, changed: true }
  }
  if (!hasSignal) {
    return { next: existing, changed: false }
  }
  const latest = existing.last_touch ?? existing.first_touch
  if (sameTouchSignal(latest, incoming)) {
    return { next: existing, changed: false }
  }
  return {
    next: { first_touch: existing.first_touch, last_touch: incoming },
    changed: true,
  }
}

export function encodeAttribution(attr: LandingAttribution): string {
  const json = JSON.stringify(attr)
  return json.length <= MAX_COOKIE_BYTES
    ? json
    : JSON.stringify({ first_touch: attr.first_touch })
}

export function decodeAttribution(
  raw: string | undefined
): LandingAttribution | null {
  if (!raw || raw.length > MAX_COOKIE_BYTES) return null
  try {
    const parsed = JSON.parse(raw) as Partial<LandingAttribution>
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.first_touch ||
      typeof parsed.first_touch.landing_path !== "string" ||
      typeof parsed.first_touch.landed_at !== "string"
    ) {
      return null
    }
    return {
      first_touch: parsed.first_touch,
      ...(parsed.last_touch &&
      typeof parsed.last_touch.landing_path === "string" &&
      typeof parsed.last_touch.landed_at === "string"
        ? { last_touch: parsed.last_touch }
        : {}),
    }
  } catch {
    return null
  }
}

export function flattenAttributionProperties(
  attr: LandingAttribution | null | undefined
): Record<string, string> {
  if (!attr) return {}
  const out: Record<string, string> = {}
  const add = (prefix: string, touch: AttributionTouch | undefined) => {
    if (!touch) return
    out[`${prefix}_landing_path`] = touch.landing_path
    for (const key of TOUCH_COMPARE_KEYS) {
      if (touch[key]) {
        out[`${prefix}_${key}`] = touch[key]!
      }
    }
  }
  add("first_touch", attr.first_touch)
  add("last_touch", attr.last_touch)
  return out
}
