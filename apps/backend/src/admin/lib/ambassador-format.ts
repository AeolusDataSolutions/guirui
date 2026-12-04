import { formatAmount } from "../utils/format-amount"

/** The one place the storefront address lives. */
export const STOREFRONT_BASE_URL = "https://guiruimatcha.com"

export type AmbassadorCountry = "US" | "CA"

export const COUNTRY_PATHS: Record<AmbassadorCountry, string> = {
  US: "us",
  CA: "ca",
}

export const CODE_HELP_TEXT = "Their name or handle plus 15, e.g. MEIQI15"

/** Same rule as the backend: 3 to 32 characters, letters, digits, _ or -. */
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/

/** Upper-cases what is typed and drops spaces. */
export function normalizeCode(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase()
}

export function isValidCode(value: string): boolean {
  return CODE_PATTERN.test(value)
}

export type ShareLink = { country: AmbassadorCountry; url: string }

export function buildShareLinks(
  code: string,
  baseUrl: string = STOREFRONT_BASE_URL
): ShareLink[] {
  const base = baseUrl.replace(/\/+$/, "")
  return (Object.keys(COUNTRY_PATHS) as AmbassadorCountry[]).map((country) => ({
    country,
    url: `${base}/${COUNTRY_PATHS[country]}?ref=${encodeURIComponent(code)}`,
  }))
}

/** The previous calendar month (UTC) as YYYY-MM. */
export function defaultReportPeriod(now: Date = new Date()): string {
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth() // 0-based, so this is the previous month's 1-based number
  return month === 0
    ? `${year - 1}-12`
    : `${year}-${String(month).padStart(2, "0")}`
}

export function isValidPeriod(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function formatMoney(amount: number, currencyCode: string): string {
  try {
    return formatAmount(amount, currencyCode.toUpperCase())
  } catch {
    return `${amount.toFixed(2)} ${currencyCode.toUpperCase()}`
  }
}

export type TextPart = { type: "text"; text: string } | { type: "link"; text: string; href: string }

/** True only for absolute http(s) URLs. */
export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null
  } catch {
    return null
  }
}

/** Splits free text into plain text and http(s) links, so links can be rendered safely. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  const pattern = /https?:\/\/[^\s<>"']+/gi
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0
    const raw = match[0].replace(/[.,;:!?)\]]+$/, "")
    const href = safeHttpUrl(raw)
    if (!href) {
      continue
    }
    if (start > last) {
      parts.push({ type: "text", text: text.slice(last, start) })
    }
    parts.push({ type: "link", text: raw, href })
    last = start + raw.length
  }
  if (last < text.length) {
    parts.push({ type: "text", text: text.slice(last) })
  }
  return parts
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "-"
  }
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export const PENDING_REASONS: Record<string, string> = {
  not_shipped: "Not shipped yet",
  in_return_window: "In the 30-day return window",
}
