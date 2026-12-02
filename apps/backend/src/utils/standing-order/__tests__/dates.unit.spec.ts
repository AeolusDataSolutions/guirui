import {
  addDays,
  addMonths,
  CADENCES,
  chargeOn,
  daysBetween,
  firstShipOn,
  followingShipOn,
  nextShipOn,
  remindOn,
  rescheduledShipOn,
  resumeShipOn,
  SHIP_DAYS,
  todayIn,
} from "../dates"

describe("constants", () => {
  it("lists the allowed cadences and ship days", () => {
    expect(CADENCES).toEqual([2, 4, 6, 8])
    expect(SHIP_DAYS).toEqual([1, 2, 3])
  })
})

describe("addDays and daysBetween", () => {
  it("adds and subtracts calendar days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02")
    expect(addDays("2027-01-02", -3)).toBe("2026-12-30")
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29")
  })

  it("counts whole days regardless of clock changes", () => {
    expect(daysBetween("2027-03-01", "2027-03-15")).toBe(14)
    expect(daysBetween("2026-10-26", "2026-11-09")).toBe(14)
    expect(daysBetween("2026-12-05", "2026-12-01")).toBe(-4)
  })

  it("rejects malformed dates", () => {
    expect(() => addDays("2026-13-01", 1)).toThrow(/date/i)
    expect(() => addDays("2026-02-30", 1)).toThrow(/date/i)
    expect(() => addDays("12/01/2026", 1)).toThrow(/date/i)
    expect(() => daysBetween("2026-12-01", "nope")).toThrow(/date/i)
    expect(() => addDays("2026-12-01", 1.5)).toThrow(/days/i)
  })
})

describe("todayIn", () => {
  it("uses the Los Angeles calendar day by default", () => {
    expect(todayIn(new Date("2026-12-02T06:00:00Z"))).toBe("2026-12-01")
    expect(todayIn(new Date("2026-12-02T09:00:00Z"))).toBe("2026-12-02")
    expect(todayIn(new Date("2026-07-02T06:59:00Z"))).toBe("2026-07-01")
  })

  it("accepts another time zone", () => {
    expect(todayIn(new Date("2026-12-02T06:00:00Z"), "UTC")).toBe("2026-12-02")
  })
})

describe("firstShipOn", () => {
  it("picks the chosen weekday in the week of order date plus the cadence", () => {
    expect(firstShipOn("2026-12-01", 4, 1)).toBe("2026-12-28")
    expect(firstShipOn("2026-12-01", 4, 2)).toBe("2026-12-29")
    expect(firstShipOn("2026-12-01", 4, 3)).toBe("2026-12-30")
  })

  it("treats Sunday as the end of the ISO week", () => {
    // Sunday 2026-12-06 + 2 weeks is Sunday 2026-12-20, whose week starts Mon 12-14
    expect(firstShipOn("2026-12-06", 2, 1)).toBe("2026-12-14")
    // Monday 2026-12-07 + 2 weeks is Monday 2026-12-21
    expect(firstShipOn("2026-12-07", 2, 1)).toBe("2026-12-21")
  })
})

describe("nextShipOn", () => {
  it("adds whole weeks, across clock changes and year ends", () => {
    expect(nextShipOn("2026-12-28", 4)).toBe("2027-01-25")
    expect(nextShipOn("2027-03-01", 2)).toBe("2027-03-15")
    expect(nextShipOn("2026-10-26", 2)).toBe("2026-11-09")
    expect(nextShipOn("2026-12-28", 8)).toBe("2027-02-22")
  })
})

describe("chargeOn and remindOn", () => {
  it("charges the day before and reminds four days before", () => {
    expect(chargeOn("2027-01-25")).toBe("2027-01-24")
    expect(remindOn("2027-01-25")).toBe("2027-01-21")
  })
})

describe("resumeShipOn", () => {
  it("takes the first matching weekday at least five days out", () => {
    expect(resumeShipOn("2026-12-01", 1)).toBe("2026-12-07")
    expect(resumeShipOn("2026-12-03", 1)).toBe("2026-12-14")
  })

  it("allows exactly five days", () => {
    // Tuesday 2026-12-01 + 5 days is Sunday; Monday is 6 away. Friday 12-04 + 5 = Wed 12-09
    expect(resumeShipOn("2026-12-04", 3)).toBe("2026-12-09")
  })

  it("never returns a date sooner than five days", () => {
    for (const day of SHIP_DAYS) {
      for (let offset = 0; offset < 14; offset += 1) {
        const today = addDays("2026-12-01", offset)
        const result = resumeShipOn(today, day)
        expect(daysBetween(today, result)).toBeGreaterThanOrEqual(5)
        expect(daysBetween(today, result)).toBeLessThan(12)
        expect(new Date(`${result}T00:00:00Z`).getUTCDay()).toBe(day)
      }
    }
  })
})

describe("addMonths", () => {
  it("keeps the day of the month when the target month has it", () => {
    expect(addMonths("2026-12-01", 6)).toBe("2027-06-01")
    expect(addMonths("2026-07-15", 6)).toBe("2027-01-15")
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
  })

  it("clamps to the last day of a shorter month", () => {
    expect(addMonths("2026-08-31", 6)).toBe("2027-02-28")
    expect(addMonths("2027-08-31", 6)).toBe("2028-02-29")
    expect(addMonths("2026-12-31", 6)).toBe("2027-06-30")
  })

  it("rejects a date that does not exist and a fractional count", () => {
    expect(() => addMonths("2026-02-30", 6)).toThrow(/Invalid date/)
    expect(() => addMonths("2026-12-01", 1.5)).toThrow(/Invalid months/)
  })
})

describe("followingShipOn", () => {
  const next = (changes: Partial<Parameters<typeof followingShipOn>[0]> = {}) =>
    followingShipOn({ shipOn: "2026-12-08", weeks: 2, day: 2, today: "2026-12-07", ...changes })

  it("is one cadence later, as nextShipOn", () => {
    for (const weeks of CADENCES) {
      expect(next({ weeks })).toBe(nextShipOn("2026-12-08", weeks))
    }
  })

  it("moves to the ship day chosen since", () => {
    expect(next({ day: 1 })).toBe("2026-12-21")
    expect(next({ day: 3 })).toBe("2026-12-23")
  })

  it("skips dates that cannot be reminded of in time, by whole cadences", () => {
    // Four days before the charge on the 21st is the last day that keeps it.
    expect(next({ today: "2026-12-17" })).toBe("2026-12-22")
    expect(next({ today: "2026-12-18" })).toBe("2027-01-05")
    expect(next({ today: "2026-12-21" })).toBe("2027-01-05")
    expect(next({ today: "2027-03-01" })).toBe("2027-03-16")
  })

  it("stays on the weekday across both clock changes", () => {
    for (const shipOn of ["2026-10-27", "2027-03-09"]) {
      expect(followingShipOn({ shipOn, weeks: 2, day: 2, today: addDays(shipOn, -1) })).toBe(addDays(shipOn, 14))
    }
  })
})

describe("rescheduledShipOn", () => {
  // 2027-01-12 is a Tuesday; the shipment before it was four weeks earlier.
  const shipOn = "2027-01-12"

  it("counts the new cadence from the shipment before, on the new day", () => {
    expect(rescheduledShipOn({ shipOn, oldWeeks: 4, weeks: 8, day: 3, today: "2026-12-01" })).toBe("2027-02-10")
    expect(rescheduledShipOn({ shipOn, oldWeeks: 4, weeks: 4, day: 1, today: "2026-12-01" })).toBe("2027-01-11")
  })

  it("never pulls a longer cadence earlier than the shipment it replaces", () => {
    const later = rescheduledShipOn({ shipOn, oldWeeks: 4, weeks: 8, day: 2, today: "2026-12-01" })
    expect(later > shipOn).toBe(true)
  })

  it("can bring a shorter cadence forward, but never within 5 days", () => {
    expect(rescheduledShipOn({ shipOn, oldWeeks: 4, weeks: 2, day: 2, today: "2026-12-01" })).toBe("2026-12-29")
    expect(rescheduledShipOn({ shipOn, oldWeeks: 4, weeks: 2, day: 2, today: "2027-01-02" })).toBe(
      resumeShipOn("2027-01-02", 2),
    )
  })
})
