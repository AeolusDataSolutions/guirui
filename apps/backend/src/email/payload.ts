export interface EmailEventsProfile {
  email: string
  first_name?: string | null
  last_name?: string | null
  phone_number?: string | null
}

export interface EmailEventPayload {
  metricName: string
  profile: EmailEventsProfile
  properties: Record<string, unknown>
  value?: number
  uniqueId?: string
}
