/**
 * "Dec 10, 2026": a locale-friendly order date without time.
 * With no timeZone it uses the runtime's own zone (the shopper's browser on
 * the client). The server has no idea where the shopper is, so server
 * renders pass SERVER_FALLBACK_TIME_ZONE and the client corrects it.
 */
export const SERVER_FALLBACK_TIME_ZONE = "America/Toronto"

export function formatOrderDate(
  value: string | Date | null | undefined,
  timeZone?: string
): string {
  if (!value) {
    return ""
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(timeZone ? { timeZone } : {}),
  }).format(date)
}
