import { CONSENT_VERSION, parseChoice } from "../choice"

const valid = { weeks: 4, day: 2, consent_version: CONSENT_VERSION }

describe("parseChoice", () => {
  it("accepts a cadence, a ship day and the current terms", () => {
    expect(parseChoice(valid)).toEqual(valid)
    expect(parseChoice({ ...valid, weeks: 8, day: 3 })).toEqual({
      ...valid,
      weeks: 8,
      day: 3,
    })
  })

  it("keeps only the three known fields", () => {
    expect(parseChoice({ ...valid, extra: "x" })).toEqual(valid)
  })

  it.each([
    ["a different terms version", { ...valid, consent_version: "2026-01-01" }],
    ["no terms version", { weeks: 4, day: 1 }],
    ["a cadence that is not offered", { ...valid, weeks: 3 }],
    ["a cadence given as text", { ...valid, weeks: "4" }],
    ["a ship day that is not offered", { ...valid, day: 5 }],
    ["a ship day of zero", { ...valid, day: 0 }],
    ["a fractional day", { ...valid, day: 1.5 }],
  ])("refuses %s", (_name, value) => {
    expect(parseChoice(value)).toBeNull()
  })

  it.each([null, undefined, "4", 4, true, [], [valid]])("refuses %p", (value) => {
    expect(parseChoice(value)).toBeNull()
  })
})
