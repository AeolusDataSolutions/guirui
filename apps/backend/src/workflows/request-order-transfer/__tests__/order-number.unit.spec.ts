import { parseOrderNumber } from "../order-number"

describe("parseOrderNumber", () => {
  it.each([
    ["9", 9],
    [" 9 ", 9],
    ["#9", 9],
    ["# 12", 12],
    [9, 9],
    ["0042", 42],
  ])("reads %p as %p", (input, expected) => {
    expect(parseOrderNumber(input)).toBe(expected)
  })

  it.each(["", "abc", "order_01H", "9.5", "-3", "0", "1e3", "12 34", "9999999999", null, undefined, 0, 1.5])(
    "rejects %p",
    (input) => {
      expect(parseOrderNumber(input)).toBeNull()
    },
  )
})
