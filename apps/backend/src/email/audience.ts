export type EmailAudience = "retail" | "wholesale"

/** Password resets share one metric, so their caller sets the audience itself. */
export function emailAudience(metricName: string): EmailAudience {
  return /^(?:Wholesale|Standing Order) /.test(metricName) ? "wholesale" : "retail"
}
