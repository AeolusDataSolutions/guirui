import { z } from "@medusajs/framework/zod"

const shortText = (max: number) => z.string().trim().min(1).max(max).optional()

export const AttributionTouchSchema = z
  .object({
    landing_path: z.string().trim().min(1).max(160),
    referrer_host: shortText(100),
    utm_source: shortText(100),
    utm_medium: shortText(100),
    utm_campaign: shortText(100),
    utm_content: shortText(100),
    utm_term: shortText(100),
    gclid: shortText(128),
    fbclid: shortText(128),
    ttclid: shortText(128),
    msclkid: shortText(128),
    ref: shortText(32),
    landed_at: z.string().trim().min(1).max(40),
  })
  .strict()

export const LandingAttributionSchema = z
  .object({
    first_touch: AttributionTouchSchema,
    last_touch: AttributionTouchSchema.optional(),
  })
  .strict()

export type AttributionTouch = z.infer<typeof AttributionTouchSchema>
export type LandingAttribution = z.infer<typeof LandingAttributionSchema>

const TOUCH_KEYS = [
  "landing_path",
  "referrer_host",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "fbclid",
  "ttclid",
  "msclkid",
  "ref",
] as const

export function wholesaleHostFromUrl(raw?: string | null): string | undefined {
  if (!raw?.trim()) return undefined
  try {
    return new URL(raw.trim()).hostname.toLowerCase() || undefined
  } catch {
    return undefined
  }
}

export function extractOrderAttribution(
  metadata: Record<string, unknown> | null | undefined
): LandingAttribution | null {
  if (!metadata || typeof metadata !== "object") return null
  const parsed = LandingAttributionSchema.safeParse(metadata.attribution)
  return parsed.success ? parsed.data : null
}

export function flattenAttribution(
  attr: LandingAttribution | null | undefined
): Record<string, string> {
  if (!attr) return {}
  const out: Record<string, string> = {}
  const add = (prefix: string, touch: AttributionTouch | undefined) => {
    if (!touch) return
    for (const key of TOUCH_KEYS) {
      const value = touch[key]
      if (value) {
        out[`${prefix}_${key}`] = value
      }
    }
  }
  add("first_touch", attr.first_touch)
  add("last_touch", attr.last_touch)
  return out
}
