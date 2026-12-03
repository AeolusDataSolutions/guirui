import {
  buildShareLinks,
  defaultReportPeriod,
  formatMoney,
  isValidCode,
  isValidPeriod,
  normalizeCode,
  safeHttpUrl,
  splitLinks,
} from "../ambassador-format"

describe("codes", () => {
  it("upper-cases and strips spaces", () => {
    expect(normalizeCode(" meiqi 15 ")).toBe("MEIQI15")
  })

  it.each([
    ["MEIQI15", true],
    ["A_B-1", true],
    ["AB", false],
    ["-ABC", false],
    ["meiqi15", false],
    ["A".repeat(33), false],
    ["A".repeat(32), true],
    ["AB CD", false],
  ])("checks %s", (code, ok) => {
    expect(isValidCode(code)).toBe(ok)
  })
})

describe("buildShareLinks", () => {
  it("builds the US and CA links", () => {
    expect(buildShareLinks("MEIQI15")).toEqual([
      { country: "US", url: "https://guiruimatcha.com/us?ref=MEIQI15" },
      { country: "CA", url: "https://guiruimatcha.com/ca?ref=MEIQI15" },
    ])
  })

  it("tolerates a trailing slash on the base", () => {
    expect(buildShareLinks("X15", "https://example.com/")[0].url).toBe(
      "https://example.com/us?ref=X15"
    )
  })
})

describe("defaultReportPeriod", () => {
  it("is the previous month", () => {
    expect(defaultReportPeriod(new Date("2026-12-03T10:00:00Z"))).toBe("2026-11")
  })

  it("rolls back over a year", () => {
    expect(defaultReportPeriod(new Date("2027-01-02T00:00:00Z"))).toBe("2026-12")
  })

  it("uses UTC at a month boundary", () => {
    expect(defaultReportPeriod(new Date("2026-03-01T00:30:00Z"))).toBe("2026-02")
  })
})

it("validates periods", () => {
  expect(isValidPeriod("2026-11")).toBe(true)
  expect(isValidPeriod("2026-13")).toBe(false)
  expect(isValidPeriod("")).toBe(false)
})

describe("formatMoney", () => {
  it("formats with currency", () => {
    expect(formatMoney(49.5, "usd")).toBe("$49.50")
    expect(formatMoney(35, "cad")).toContain("35.00")
  })

  it("falls back for a bad currency code", () => {
    expect(formatMoney(5, "??")).toBe("5.00 ??")
  })
})

describe("links", () => {
  it("accepts only http(s)", () => {
    expect(safeHttpUrl("https://instagram.com/a")).toBe("https://instagram.com/a")
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull()
    expect(safeHttpUrl("not a url")).toBeNull()
  })

  it("splits text around links and trims trailing punctuation", () => {
    expect(splitLinks("see https://a.com/x, and @me")).toEqual([
      { type: "text", text: "see " },
      { type: "link", text: "https://a.com/x", href: "https://a.com/x" },
      { type: "text", text: ", and @me" },
    ])
  })

  it("leaves javascript: text as plain text", () => {
    expect(splitLinks("javascript:alert(1)")).toEqual([
      { type: "text", text: "javascript:alert(1)" },
    ])
  })
})
