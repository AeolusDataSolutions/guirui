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
  "add_to_cart",
  "begin_checkout",
  "newsletter_subscription_requested",
  "product_search_result_selected",
  "promotion_applied",
  "return_requested",
  "review_submitted",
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
    if (!properties.market && url.pathname !== "/") return null
    const publicSections = [
      "products", "journal", "origin", "brew", "policies", "faq", "glossary",
      "contact", "partners", "ambassadors", "store", "cart",
    ]
    if (section && !publicSections.includes(section)) return null
    const path = properties.market
      ? "/" + market + (section ? "/" + section : "")
      : "/"
    properties.$pathname = path
    properties.$current_url = url.origin + path
  }
  if (event === "add_to_cart" || event === "begin_checkout") {
    const count = event === "add_to_cart" ? "quantity" : "item_count"
    const value = data[count]
    if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
      properties[count] = Math.min(value, 100)
    }
    const flag = event === "add_to_cart" ? "is_subscription" : "has_subscription"
    if (typeof data[flag] === "boolean") properties[flag] = data[flag]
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
