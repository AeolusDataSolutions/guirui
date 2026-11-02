"use client"

/**
 * Thin wrappers around Klaviyo's onsite object. They queue calls until
 * klaviyo.js loads and no-op when NEXT_PUBLIC_KLAVIYO_COMPANY_ID is unset.
 */

type KlaviyoQueue = {
  push: (args: unknown[]) => void
}

declare global {
  interface Window {
    klaviyo?: KlaviyoQueue
    _learnq?: unknown[][]
  }
}

export const KLAVIYO_COMPANY_ID = process.env.NEXT_PUBLIC_KLAVIYO_COMPANY_ID

function queue(args: unknown[]) {
  if (typeof window === "undefined" || !KLAVIYO_COMPANY_ID) {
    return
  }
  window._learnq = window._learnq || []
  if (window.klaviyo) {
    window.klaviyo.push(args)
  } else {
    window._learnq.push(args)
  }
}

export function identify(profile: { email: string; [key: string]: unknown }) {
  queue(["identify", { $email: profile.email, ...profile }])
}

export function track(event: string, properties: Record<string, unknown>) {
  queue(["track", event, properties])
}
