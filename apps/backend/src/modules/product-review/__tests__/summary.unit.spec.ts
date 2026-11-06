import { reviewSummary } from "../utils/summary"

describe("reviewSummary", () => {
  it("returns a null average and zero counts when there are no ratings", () => {
    expect(reviewSummary([])).toEqual({
      average: null,
      count: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    })
  })

  it("averages to one decimal place", () => {
    const summary = reviewSummary([5, 5, 4, 4, 4])
    expect(summary.average).toBe(4.4)
    expect(summary.count).toBe(5)
  })

  it("rounds half-up at the first decimal", () => {
    // mean of [4, 5] is 4.5 exactly
    expect(reviewSummary([4, 5]).average).toBe(4.5)
    // mean of [4, 4, 5] is 4.333...
    expect(reviewSummary([4, 4, 5]).average).toBe(4.3)
  })

  it("counts each star value into the distribution", () => {
    const summary = reviewSummary([1, 2, 2, 5, 5, 5, 4])
    expect(summary.distribution).toEqual({ 1: 1, 2: 2, 3: 0, 4: 1, 5: 3 })
  })

  it("ignores ratings below 1 or above 5", () => {
    const summary = reviewSummary([0, 6, -1, 3])
    expect(summary).toEqual({
      average: 3,
      count: 1,
      distribution: { 1: 0, 2: 0, 3: 1, 4: 0, 5: 0 },
    })
  })

  it("ignores non-integer and non-finite ratings", () => {
    const summary = reviewSummary([4.5, Number.NaN, Number.POSITIVE_INFINITY, 2])
    expect(summary.count).toBe(1)
    expect(summary.average).toBe(2)
    expect(summary.distribution[2]).toBe(1)
  })

  it("returns a null average when every rating is invalid", () => {
    expect(reviewSummary([0, 9]).average).toBeNull()
    expect(reviewSummary([0, 9]).count).toBe(0)
  })

  it("does not mutate the input array", () => {
    const input = [3, 1, 5]
    reviewSummary(input)
    expect(input).toEqual([3, 1, 5])
  })
})
