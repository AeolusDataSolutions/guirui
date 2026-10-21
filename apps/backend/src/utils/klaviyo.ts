/**
 * Klaviyo API Client Helper for Medusa v2
 * Connects to Klaviyo REST API (revision 2024-10-15)
 */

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
      headers: {
        Authorization: `Klaviyo-API-Key ${key}`,
        revision: KLAVIYO_REVISION,
        "content-type": "application/vnd.api+json",
        accept: "application/vnd.api+json",
      },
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
    const res = await fetch(`${KLAVIYO_API_URL}/profiles/`, {
      method: "POST",
      headers: {
        Authorization: `Klaviyo-API-Key ${key}`,
        revision: KLAVIYO_REVISION,
        "content-type": "application/vnd.api+json",
        accept: "application/vnd.api+json",
      },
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
