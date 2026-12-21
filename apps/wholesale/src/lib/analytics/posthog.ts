import { matchOutreachAlias } from "../util/attribution.ts"

// Staging's Access gateway requires credentials. Never proxy those to analytics.
const key = process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging"
  ? undefined
  : process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim()
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "/ingest"

// An in-memory visit ends on a full reload. Never use an account or order ID.
let visit: string | undefined

export function permitsAnalytics(
  browser: { doNotTrack?: string | null; globalPrivacyControl?: boolean }
) {
  return !browser.globalPrivacyControl && !["1", "yes"].includes(browser.doNotTrack ?? "")
}

const events = new Set([
  "$pageview",
  "web_vital",
  "client_error",
  "application_started",
  "application_address_ready",
  "application_received",
])

// Construct every property from scratch. Never forward arbitrary URL segments,
// query parameters, referrers, exception details, form values or SDK context.
export function analyticsProperties(
  event: string,
  url: URL,
  data: Record<string, unknown> = {}
): Record<string, unknown> | null {
  if (!events.has(event)) return null
  const [, market, section] = url.pathname.split("/")
  const properties: Record<string, unknown> = {}
  if (market === "us" || market === "ca") properties.market = market
  if (url.pathname === "/") {
    properties.market = process.env.NEXT_PUBLIC_DEFAULT_REGION === "ca" ? "ca" : "us"
  }
  if (event === "web_vital") {
    const { name, value, viewport } = data
    if (name !== "LCP" && name !== "CLS" && name !== "INP") return null
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null
    if (viewport !== "mobile" && viewport !== "desktop") return null
    // Explicit form events are allowed, but never attribute vitals to forms.
    if (section === "apply" || section === "cart") return null
    if (!analyticsProperties("$pageview", url)) return null
    return {
      ...properties,
      section: section || "home",
      viewport,
      name,
      value: name === "CLS" ? Number(value.toFixed(3)) : Math.round(value),
    }
  }
  if (event === "$pageview") {
    const alias = matchOutreachAlias(url.pathname)
    const route = /^(?:us|ca)$/.test(market) ? market : null
    if (!route && url.pathname !== "/") return null
    if (section && !["apply", "store", "guides", "products"].includes(section)) {
      return null
    }
    const path = alias && !alias.offerToken
      ? alias.aliasPath
      : route ? "/" + route + (section ? "/" + section : "") : "/"
    if (alias && !url.searchParams.has("invite")) {
      properties.utm_source = alias.utm_source
      properties.utm_medium = alias.utm_medium
      properties.outreach_market = alias.market
      properties.outreach_channel = alias.channel
    }
    properties.$pathname = path
    properties.$current_url = url.origin + path
  }
  return properties
}

export function captureEvent(event: string, data?: Record<string, unknown>) {
  if (!key || typeof window === "undefined" || !permitsAnalytics(navigator)) return
  try {
    // Honor opt-outs stored by the previous browser SDK, without creating storage.
    const optOut = "__ph_opt_in_out_" + key
    if (window.localStorage.getItem(optOut) === "0" ||
        document.cookie.split("; ").includes(optOut + "=0")) return
    const properties = analyticsProperties(event, new URL(window.location.href), data)
    if (!properties) return
    const distinctId = event === "web_vital"
      ? window.crypto.randomUUID()
      : (visit ??= window.crypto.randomUUID())
    // The capture endpoint needs no SDK, recording scripts or remote config.
    // Omit Referer explicitly even when the ingestion proxy is same-origin.
    void fetch(host + "/i/v0/e", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        distinct_id: distinctId,
        event,
        properties: { ...properties, $process_person_profile: false, $geoip_disable: true },
      }),
    }).catch(() => undefined)
  } catch {
    // Storage can be restricted. Skip analytics without interrupting commerce.
  }
}

export function captureException(_error: unknown, _details?: Record<string, unknown>) {
  captureEvent("client_error")
}
