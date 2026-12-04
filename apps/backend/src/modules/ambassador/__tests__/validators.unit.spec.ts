import {
  AdminAmbassadorReportQuery,
  AdminCreateAmbassador,
  AdminCreateAmbassadorPayout,
  AdminListAmbassadorsQuery,
  AdminUpdateAmbassador,
  AdminUpdateAmbassadorApplication,
} from "../utils/validators"

const valid = { name: "Mei Qi", email: "MeiQi@Example.com", country: "US", code: "meiqi15" }

describe("AdminCreateAmbassador", () => {
  it("upper-cases the code and lower-cases the email", () => {
    const parsed = AdminCreateAmbassador.parse(valid)
    expect(parsed.code).toBe("MEIQI15")
    expect(parsed.email).toBe("meiqi@example.com")
  })

  it.each(["AB", "A".repeat(33), "-ABC", "_ABC", "AB CD", "AB.CD", "ÄBC"])("rejects code %s", (code) => {
    expect(AdminCreateAmbassador.safeParse({ ...valid, code }).success).toBe(false)
  })

  it.each(["ABC", "9ABC", "A-B_C", "A".repeat(32)])("accepts code %s", (code) => {
    expect(AdminCreateAmbassador.safeParse({ ...valid, code }).success).toBe(true)
  })

  it("only takes US or CA", () => {
    expect(AdminCreateAmbassador.safeParse({ ...valid, country: "GB" }).success).toBe(false)
  })

  it("takes optional payout_email and notes", () => {
    const parsed = AdminCreateAmbassador.parse({ ...valid, payout_email: "Pay@Example.com", notes: " met at café " })
    expect(parsed).toMatchObject({ payout_email: "pay@example.com", notes: "met at café" })
    expect(AdminCreateAmbassador.safeParse({ ...valid, payout_email: "nope" }).success).toBe(false)
  })

  it("requires name and email", () => {
    expect(AdminCreateAmbassador.safeParse({ ...valid, name: " " }).success).toBe(false)
    expect(AdminCreateAmbassador.safeParse({ ...valid, email: undefined }).success).toBe(false)
  })
})

describe("AdminUpdateAmbassador", () => {
  it("accepts notes, payout_email and status, with null clearing the first two", () => {
    expect(AdminUpdateAmbassador.parse({ notes: null, payout_email: null, status: "ended" })).toEqual({
      notes: null,
      payout_email: null,
      status: "ended",
    })
  })

  it("rejects an empty body and an unknown status", () => {
    expect(AdminUpdateAmbassador.safeParse({}).success).toBe(false)
    expect(AdminUpdateAmbassador.safeParse({ status: "paused" }).success).toBe(false)
  })
})

describe("AdminAmbassadorReportQuery", () => {
  it("accepts a period, a date or nothing", () => {
    expect(AdminAmbassadorReportQuery.safeParse({ period: "2026-11" }).success).toBe(true)
    expect(AdminAmbassadorReportQuery.safeParse({ as_of: "2026-11-30" }).success).toBe(true)
    expect(AdminAmbassadorReportQuery.safeParse({}).success).toBe(true)
  })

  it("rejects bad formats and both at once", () => {
    expect(AdminAmbassadorReportQuery.safeParse({ period: "2026-13" }).success).toBe(false)
    expect(AdminAmbassadorReportQuery.safeParse({ period: "2026-1" }).success).toBe(false)
    expect(AdminAmbassadorReportQuery.safeParse({ as_of: "2026-02-30" }).success).toBe(false)
    expect(AdminAmbassadorReportQuery.safeParse({ as_of: "11/30/2026" }).success).toBe(false)
    expect(AdminAmbassadorReportQuery.safeParse({ period: "2026-11", as_of: "2026-11-30" }).success).toBe(false)
  })
})

describe("AdminCreateAmbassadorPayout", () => {
  const payout = { period: "2026-11", amount: 25.5, currency_code: "USD", reference: " PP-123 " }

  it("normalizes currency and trims the reference", () => {
    expect(AdminCreateAmbassadorPayout.parse(payout)).toEqual({
      period: "2026-11",
      amount: 25.5,
      currency_code: "usd",
      reference: "PP-123",
    })
  })

  it("rejects zero, negative or sub-cent amounts, other currencies and bad periods", () => {
    for (const bad of [
      { amount: 0 },
      { amount: -5 },
      { amount: 10.123 },
      { currency_code: "eur" },
      { period: "2026-00" },
      { period: "Nov 2026" },
    ]) {
      expect(AdminCreateAmbassadorPayout.safeParse({ ...payout, ...bad }).success).toBe(false)
    }
  })

  it("makes the reference optional", () => {
    const { reference: _reference, ...rest } = payout
    expect(AdminCreateAmbassadorPayout.safeParse(rest).success).toBe(true)
  })
})

describe("list and application validators", () => {
  it("coerces paging with defaults", () => {
    expect(AdminListAmbassadorsQuery.parse({ limit: "10", offset: "5" })).toEqual({ limit: 10, offset: 5 })
    expect(AdminListAmbassadorsQuery.parse({})).toEqual({ limit: 50, offset: 0 })
    expect(AdminListAmbassadorsQuery.safeParse({ limit: "0" }).success).toBe(false)
  })

  it("sets application status to new, invited or declined", () => {
    for (const status of ["new", "invited", "declined"]) {
      expect(AdminUpdateAmbassadorApplication.safeParse({ status }).success).toBe(true)
    }
    expect(AdminUpdateAmbassadorApplication.safeParse({ status: "approved" }).success).toBe(false)
  })
})
