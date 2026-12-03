import { csvCell, reportToCsv, REPORT_CSV_COLUMNS } from "../utils/csv"
import { buildReport, resolveWindow, type ReportOrder } from "../utils/report"

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('a, "b"')).toBe('"a, ""b"""')
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"')
  })

  it("defuses spreadsheet formulas in text", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)")
    expect(csvCell("@cmd")).toBe("'@cmd")
  })

  it("writes numbers, booleans and blanks plainly", () => {
    expect(csvCell(-3.5)).toBe("-3.5")
    expect(csvCell(true)).toBe("true")
    expect(csvCell(null)).toBe("")
    expect(csvCell(undefined)).toBe("")
  })
})

describe("reportToCsv", () => {
  const order: ReportOrder = {
    id: "order_1",
    display_id: 7,
    email: "friend@example.com",
    created_at: "2026-10-01T00:00:00Z",
    currency_code: "usd",
    is_wholesale: false,
    adjustment_codes: ["MEIQI15"],
    adjustment_promotion_ids: [],
    fulfillments: [{ delivered_at: "2026-10-06T00:00:00Z" }],
    items: [{ quantity: 1, subtotal: 100, discount_total: 15, returned_quantity: 0 }],
    refunded_total: 0,
    total: 85,
    tax_total: 0,
  }
  const report = buildReport({
    ambassadors: [
      {
        id: "amb_1",
        name: '=Mei, "Qi"',
        email: "meiqi@example.com",
        country: "US",
        code: "MEIQI15",
        promotion_id: "promo_1",
        payout_email: null,
        status: "active",
      },
    ],
    orders: [order],
    payouts: [],
    window: resolveWindow({ period: "2026-11" }),
  })

  it("has a header, a summary row and an order row", () => {
    const lines = reportToCsv(report).trimEnd().split("\r\n")
    expect(lines[0]).toBe(REPORT_CSV_COLUMNS.join(","))
    expect(lines).toHaveLength(3)
    expect(lines[1].startsWith("summary,amb_1,")).toBe(true)
    expect(lines[2].startsWith("eligible_order,amb_1,")).toBe(true)
  })

  it("escapes the ambassador name", () => {
    expect(reportToCsv(report)).toContain(`"'=Mei, ""Qi"""`)
  })

  it("keeps every row the same width", () => {
    const lines = reportToCsv(report).trimEnd().split("\r\n")
    // Count separators outside quotes.
    const width = (line: string) => {
      let quoted = false
      let commas = 0
      for (const char of line) {
        if (char === '"') quoted = !quoted
        else if (char === "," && !quoted) commas += 1
      }
      return commas + 1
    }
    expect(lines.map(width).every((w) => w === REPORT_CSV_COLUMNS.length)).toBe(true)
  })
})
