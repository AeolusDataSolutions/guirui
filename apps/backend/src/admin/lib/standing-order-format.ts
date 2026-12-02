/** Money as the currency's own format, from dollars. */
export const formatMoney = (value: number | null, currency: string): string =>
  value === null
    ? "—"
    : new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(value)

/** A `YYYY-MM-DD` date as written, with no time zone shifting it. */
export const formatDay = (value: string | null): string =>
  value
    ? new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
        timeZone: "UTC",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—"

export const cadenceLabel = (weeks: number): string => `Every ${weeks} weeks`

const RUN_COLORS = {
  scheduled: "grey",
  reminded: "blue",
  processing: "blue",
  succeeded: "green",
  held: "orange",
  failed: "red",
  skipped: "grey",
  needs_attention: "red",
} as const

const ORDER_COLORS = { active: "green", paused: "orange", canceled: "grey" } as const

type Color = "grey" | "blue" | "green" | "orange" | "red"

export const runColor = (status: string): Color => (RUN_COLORS as Record<string, Color>)[status] ?? "grey"
export const orderColor = (status: string): Color => (ORDER_COLORS as Record<string, Color>)[status] ?? "grey"
export const statusLabel = (status: string): string => status.replace(/_/g, " ")
