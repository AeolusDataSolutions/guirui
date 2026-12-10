/** "Dec 10, 2026": a stable, locale-friendly order date without time. */
export function formatOrderDate(value: string | Date | null | undefined): string {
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
    timeZone: "America/Toronto",
  }).format(date)
}
