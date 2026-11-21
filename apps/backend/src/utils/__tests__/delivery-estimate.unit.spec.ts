import { MedusaError } from "@medusajs/framework/utils"
import { addBusinessDays, estimateDelivery } from "../delivery-estimate"

const iso = (date: Date) => date.toISOString()

describe("addBusinessDays", () => {
  it("skips a weekend when adding from a Friday", () => {
    // Friday 2026-11-06 + 1 business day -> Monday 2026-11-09
    const friday = new Date("2026-11-06T15:00:00.000Z")

    expect(iso(addBusinessDays(friday, 1))).toBe("2026-11-09T15:00:00.000Z")
  })

  it("counts Monday to Friday correctly from a Friday", () => {
    const friday = new Date("2026-11-06T15:00:00.000Z")

    // Mon, Tue, Wed, Thu, Fri -> the following Friday
    expect(iso(addBusinessDays(friday, 5))).toBe("2026-11-13T15:00:00.000Z")
  })

  it("starts counting after a Saturday ship date", () => {
    // Saturday 2026-11-07 + 3 -> Wednesday 2026-11-11
    const saturday = new Date("2026-11-07T10:00:00.000Z")

    expect(iso(addBusinessDays(saturday, 3))).toBe("2026-11-11T10:00:00.000Z")
  })

  it("starts counting after a Sunday ship date", () => {
    // Sunday 2026-11-08 + 5 -> Friday 2026-11-13
    const sunday = new Date("2026-11-08T10:00:00.000Z")

    expect(iso(addBusinessDays(sunday, 5))).toBe("2026-11-13T10:00:00.000Z")
  })

  it("returns the same instant for zero days, as a new Date", () => {
    const start = new Date("2026-11-04T09:30:00.000Z")
    const result = addBusinessDays(start, 0)

    expect(iso(result)).toBe(iso(start))
    expect(result).not.toBe(start)
  })

  it("does not mutate the input date", () => {
    const start = new Date("2026-11-06T15:00:00.000Z")
    addBusinessDays(start, 4)

    expect(iso(start)).toBe("2026-11-06T15:00:00.000Z")
  })

  it("keeps the UTC time of day", () => {
    const start = new Date("2026-11-02T23:59:59.000Z")

    expect(iso(addBusinessDays(start, 2))).toBe("2026-11-04T23:59:59.000Z")
  })

  it("crosses a month boundary", () => {
    // Tuesday 2026-10-27 + 5 -> Tuesday 2026-11-03
    const start = new Date("2026-10-27T12:00:00.000Z")

    expect(iso(addBusinessDays(start, 5))).toBe("2026-11-03T12:00:00.000Z")
  })

  it("throws for a negative number of days", () => {
    expect(() => addBusinessDays(new Date("2026-11-04T00:00:00Z"), -1)).toThrow(
      MedusaError
    )
  })

  it("throws for a fractional number of days", () => {
    expect(() => addBusinessDays(new Date("2026-11-04T00:00:00Z"), 1.5)).toThrow(
      MedusaError
    )
  })

  it("throws for an invalid date", () => {
    expect(() => addBusinessDays(new Date("not a date"), 1)).toThrow(MedusaError)
  })
})

describe("estimateDelivery", () => {
  // Wednesday 2026-11-04 10:00 UTC
  const wednesday = new Date("2026-11-04T10:00:00.000Z")

  it("uses 3 to 5 business days for the US", () => {
    // +3 -> Mon 2026-11-09, +5 -> Wed 2026-11-11
    const result = estimateDelivery(wednesday, "us")

    expect(iso(result.from)).toBe("2026-11-09T10:00:00.000Z")
    expect(iso(result.to)).toBe("2026-11-11T10:00:00.000Z")
  })

  it("uses 5 to 8 business days for Canada", () => {
    // +5 -> Wed 2026-11-11, +8 -> Mon 2026-11-16
    const result = estimateDelivery(wednesday, "ca")

    expect(iso(result.from)).toBe("2026-11-11T10:00:00.000Z")
    expect(iso(result.to)).toBe("2026-11-16T10:00:00.000Z")
  })

  it("uses 5 to 8 business days for any other country", () => {
    const result = estimateDelivery(wednesday, "gb")

    expect(iso(result.from)).toBe("2026-11-11T10:00:00.000Z")
    expect(iso(result.to)).toBe("2026-11-16T10:00:00.000Z")
  })

  it("uses the 5 to 8 window when the country is missing", () => {
    const result = estimateDelivery(wednesday, null)

    expect(iso(result.from)).toBe("2026-11-11T10:00:00.000Z")
    expect(iso(result.to)).toBe("2026-11-16T10:00:00.000Z")
  })

  it("matches the country case-insensitively", () => {
    expect(estimateDelivery(wednesday, "US")).toEqual(
      estimateDelivery(wednesday, "us")
    )
  })

  it("treats an omitted country as the default window", () => {
    expect(estimateDelivery(wednesday)).toEqual(
      estimateDelivery(wednesday, null)
    )
  })

  it("skips the weekend for a Friday US shipment", () => {
    // Friday 2026-11-06 + 3 -> Wednesday 2026-11-11; + 5 -> Friday 2026-11-13
    const friday = new Date("2026-11-06T10:00:00.000Z")
    const result = estimateDelivery(friday, "us")

    expect(iso(result.from)).toBe("2026-11-11T10:00:00.000Z")
    expect(iso(result.to)).toBe("2026-11-13T10:00:00.000Z")
  })

  it("skips the weekend for a Saturday Canadian shipment", () => {
    // Saturday 2026-11-07 + 5 -> Fri 2026-11-13; + 8 -> Wed 2026-11-18
    const saturday = new Date("2026-11-07T10:00:00.000Z")
    const result = estimateDelivery(saturday, "ca")

    expect(iso(result.from)).toBe("2026-11-13T10:00:00.000Z")
    expect(iso(result.to)).toBe("2026-11-18T10:00:00.000Z")
  })

  it("returns a from date that is never after the to date", () => {
    const result = estimateDelivery(wednesday, "us")

    expect(result.from.getTime()).toBeLessThanOrEqual(result.to.getTime())
  })
})
