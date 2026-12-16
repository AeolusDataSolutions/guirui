import {
  matchOutreachAlias,
  redactSensitivePath,
  sanitizeUrlForAnalytics,
} from "../util/attribution.ts"
import type { CaptureResult, PostHog } from "posthog-js"

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() || ""
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "/ingest"

let clientPromise: Promise<PostHog | null> | null = null
let initialized = false

export function isPostHogConfigured(): boolean {
  return Boolean(POSTHOG_KEY)
}

/** Strips signed tokens and sensitive query params from PostHog payloads. */
export function sanitizePostHogEvent<
  T extends {
    event?: string
    properties?: Record<string, unknown>
    $set_once?: Record<string, unknown>
  },
>(event: T): T {
  const props = event?.properties
  if (!props || typeof props !== "object") return event

  return {
    ...event,
    properties: tagOutreachPageview(
      event,
      sanitizeProperties(props),
      props
    ),
    ...(event.$set_once && {
      $set_once: sanitizeProperties(event.$set_once),
    }),
  }
}

/** Adds channel and market to a landing pageview on one of the four short links. */
function tagOutreachPageview(
  event: { event?: string },
  sanitized: Record<string, unknown>,
  raw: Record<string, unknown>
): Record<string, unknown> {
  if (event.event !== "$pageview") return sanitized
  const rawUrl = raw.$current_url
  if (typeof rawUrl !== "string" || !rawUrl) return sanitized
  try {
    const url = new URL(rawUrl, "https://wholesale.guiruimatcha.com")
    if (url.searchParams.has("invite")) return sanitized
    const alias = matchOutreachAlias(url.pathname)
    if (!alias) return sanitized
    return {
      ...sanitized,
      utm_source: alias.utm_source,
      utm_medium: alias.utm_medium,
      outreach_market: alias.market,
      outreach_channel: alias.channel,
    }
  } catch {
    return sanitized
  }
}

function sanitizeProperties(
  props: Record<string, unknown>
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = { ...props }
  for (const key of [
    "$current_url",
    "$referrer",
    "$initial_current_url",
    "$session_entry_url",
    "$session_entry_referrer",
    "$referring_domain",
  ]) {
    const val = sanitized[key]
    if (typeof val === "string" && val) {
      sanitized[key] =
        key === "$referring_domain" ? val : sanitizeUrlForAnalytics(val)
    }
  }
  for (const key of ["$pathname", "$prev_pageview_pathname"]) {
    const val = sanitized[key]
    if (typeof val === "string" && val) {
      sanitized[key] = redactSensitivePath(val)
    }
  }
  return sanitized
}

export async function initPostHog(): Promise<PostHog | null> {
  if (typeof window === "undefined" || !POSTHOG_KEY) return null
  if (clientPromise) return clientPromise

  clientPromise = import("posthog-js")
    .then(({ default: posthog }) => {
      if (!initialized) {
        posthog.init(POSTHOG_KEY, {
          api_host: POSTHOG_HOST,
          ui_host: "https://us.posthog.com",
          persistence: "localStorage+cookie",
          capture_pageview: "history_change",
          capture_pageleave: true,
          autocapture: true,
          capture_exceptions: true,
          // A replay records the raw page address, which before_send does not
          // reach. An invitation link must not end up in one.
          disable_session_recording: new URLSearchParams(
            window.location.search
          ).has("invite"),
          session_recording: {
            maskAllInputs: true,
            maskTextSelector: "[data-ph-mask]",
          },
          disable_surveys: true,
          person_profiles: "identified_only",
          before_send: (event: CaptureResult | null) =>
            event ? sanitizePostHogEvent(event) : null,
        })
        initialized = true
      }
      return posthog
    })
    .catch(() => null)

  return clientPromise
}

export function capturePageview(url: string): void {
  if (typeof window === "undefined" || !POSTHOG_KEY) return
  void initPostHog().then((client) => {
    client?.capture("$pageview", {
      $current_url: sanitizeUrlForAnalytics(url),
    })
  })
}

export function captureEvent(
  event: string,
  properties?: Record<string, unknown>
): void {
  if (typeof window === "undefined" || !POSTHOG_KEY) return
  void initPostHog().then((client) => {
    client?.capture(event, properties)
  })
}

export function captureException(
  error: unknown,
  additionalProperties?: Record<string, unknown>
): void {
  if (typeof window === "undefined" || !POSTHOG_KEY) return
  void initPostHog().then((client) => {
    client?.captureException(error, additionalProperties)
  })
}
