/**
 * Klaviyo API Client Helper for Medusa v2
 * Connects to Klaviyo REST API (revision 2024-10-15)
 */

import { redactPayloadForLog } from "./lifecycle-payloads"

export interface KlaviyoProfile {
  email: string
  first_name?: string | null
  last_name?: string | null
  phone_number?: string | null
  properties?: Record<string, unknown>
}

export interface KlaviyoEventPayload {
  metricName: string
  profile: KlaviyoProfile
  properties: Record<string, unknown>
  value?: number
  uniqueId?: string
}

/** The only logger method the dispatch helper needs. */
export type KlaviyoDebugLogger = { debug(message: string): void }

const KLAVIYO_API_URL = "https://a.klaviyo.com/api"
const KLAVIYO_REVISION = "2024-10-15"

export async function sendKlaviyoEvent(
  payload: KlaviyoEventPayload,
  apiKey?: string
): Promise<boolean> {
  const key = apiKey || process.env.KLAVIYO_API_KEY
  if (!key) {
    return false
  }

  const body = {
    data: {
      type: "event",
      attributes: {
        properties: payload.properties,
        metric: {
          data: {
            type: "metric",
            attributes: {
              name: payload.metricName,
            },
          },
        },
        profile: {
          data: {
            type: "profile",
            attributes: {
              email: payload.profile.email,
              first_name: payload.profile.first_name,
              last_name: payload.profile.last_name,
              phone_number: payload.profile.phone_number,
              properties: payload.profile.properties,
            },
          },
        },
        value: payload.value,
        unique_id: payload.uniqueId,
      },
    },
  }

  try {
    const res = await fetch(`${KLAVIYO_API_URL}/events/`, {
      method: "POST",
      headers: klaviyoHeaders(key),
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error(`[Klaviyo] Failed to send event ${payload.metricName}:`, res.status, errText)
      return false
    }

    return true
  } catch (err) {
    console.error(`[Klaviyo] Error sending event ${payload.metricName}:`, err)
    return false
  }
}

export function isKlaviyoConfigured(): boolean {
  return Boolean(process.env.KLAVIYO_API_KEY)
}

/**
 * Sends a lifecycle event when KLAVIYO_API_KEY is set. Without a key it logs the
 * would-be payload at debug level, redacted, so a local run shows exactly what
 * would be sent. Resolves true only when Klaviyo accepted the event.
 */
export async function dispatchKlaviyoEvent(
  payload: KlaviyoEventPayload,
  logger: KlaviyoDebugLogger
): Promise<boolean> {
  if (!isKlaviyoConfigured()) {
    logger.debug(
      `[Klaviyo] KLAVIYO_API_KEY unset; would send ${payload.metricName}: ${JSON.stringify(redactPayloadForLog(payload))}`
    )
    return false
  }
  return sendKlaviyoEvent(payload)
}

function klaviyoHeaders(key: string) {
  return {
    Authorization: `Klaviyo-API-Key ${key}`,
    revision: KLAVIYO_REVISION,
    "content-type": "application/vnd.api+json",
    accept: "application/vnd.api+json",
  }
}

/**
 * Creates the profile, or updates it if the email already exists, so repeat
 * signups and returning customers keep their custom properties current.
 */
export async function createOrUpdateKlaviyoProfile(
  profile: KlaviyoProfile,
  apiKey?: string
): Promise<boolean> {
  const key = apiKey || process.env.KLAVIYO_API_KEY
  if (!key) {
    return false
  }

  const body = {
    data: {
      type: "profile",
      attributes: {
        email: profile.email,
        first_name: profile.first_name,
        last_name: profile.last_name,
        phone_number: profile.phone_number,
        properties: profile.properties,
      },
    },
  }

  try {
    const res = await fetch(`${KLAVIYO_API_URL}/profile-import/`, {
      method: "POST",
      headers: klaviyoHeaders(key),
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error("[Klaviyo] Failed to sync profile:", res.status, errText)
      return false
    }

    return true
  } catch (err) {
    console.error("[Klaviyo] Error syncing profile:", err)
    return false
  }
}

/**
 * Subscribes an email to a list with explicit email marketing consent.
 * Klaviyo processes the job asynchronously; a 202 means it was accepted.
 */
export async function subscribeToKlaviyoList(
  input: { email: string; listId: string; source: string },
  apiKey?: string
): Promise<boolean> {
  const key = apiKey || process.env.KLAVIYO_API_KEY
  if (!key) {
    return false
  }

  const body = {
    data: {
      type: "profile-subscription-bulk-create-job",
      attributes: {
        custom_source: input.source,
        profiles: {
          data: [
            {
              type: "profile",
              attributes: {
                email: input.email,
                subscriptions: {
                  email: { marketing: { consent: "SUBSCRIBED" } },
                },
              },
            },
          ],
        },
      },
      relationships: {
        list: { data: { type: "list", id: input.listId } },
      },
    },
  }

  try {
    const res = await fetch(
      `${KLAVIYO_API_URL}/profile-subscription-bulk-create-jobs/`,
      {
        method: "POST",
        headers: klaviyoHeaders(key),
        body: JSON.stringify(body),
      }
    )

    if (!res.ok) {
      const errText = await res.text()
      console.error("[Klaviyo] Failed to subscribe profile:", res.status, errText)
      return false
    }

    return true
  } catch (err) {
    console.error("[Klaviyo] Error subscribing profile:", err)
    return false
  }
}
