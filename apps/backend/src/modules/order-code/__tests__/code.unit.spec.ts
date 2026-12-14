import {
  generateOrderCode,
  ORDER_CODE_ALPHABET,
  parseOrderCode,
} from "../utils/code"

describe("generateOrderCode", () => {
  it("is GR- plus six characters from the safe alphabet", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateOrderCode()
      expect(code).toMatch(/^GR-[0-9A-HJKMNP-TV-Z]{6}$/)
      expect(code.slice(3).split("").every((c) => ORDER_CODE_ALPHABET.includes(c))).toBe(true)
    }
  })

  it("never uses the ambiguous letters", () => {
    expect(ORDER_CODE_ALPHABET).toHaveLength(32)
    for (const bad of ["I", "L", "O", "U"]) expect(ORDER_CODE_ALPHABET).not.toContain(bad)
  })

  it("maps the random index onto the alphabet", () => {
    let next = 0
    expect(generateOrderCode(() => next++)).toBe("GR-012345")
    expect(generateOrderCode(() => 31)).toBe("GR-ZZZZZZ")
  })
})

describe("parseOrderCode", () => {
  it.each([
    ["GR-7K3M9Q", "GR-7K3M9Q"],
    ["gr-7k3m9q", "GR-7K3M9Q"],
    ["  GR-7K3M9Q  ", "GR-7K3M9Q"],
    ["#GR-7K3M9Q", "GR-7K3M9Q"],
    ["# gr-7k3m9q", "GR-7K3M9Q"],
    ["GR7K3M9Q", "GR-7K3M9Q"],
    ["7K3M9Q", "GR-7K3M9Q"],
    ["#7k3m9q", "GR-7K3M9Q"],
    ["GR-7K3MOQ", "GR-7K3M0Q"],
    ["GR-7K3MIQ", "GR-7K3M1Q"],
    ["GR-7K3MLQ", "GR-7K3M1Q"],
    ["GR-ABCDEF", "GR-ABCDEF"],
  ])("reads %p as %p", (input, expected) => {
    expect(parseOrderCode(input)).toBe(expected)
  })

  it.each(["", "   ", "9", "#9", "GR-", "GR-7K3M9", "GR-7K3M9QX", "GR-7K3M9U", "GR-7K3M_Q", "order_01ABC"])(
    "rejects %p",
    (input) => {
      expect(parseOrderCode(input)).toBeNull()
    },
  )

  it("rejects non-strings", () => {
    expect(parseOrderCode(9)).toBeNull()
    expect(parseOrderCode(null)).toBeNull()
    expect(parseOrderCode(undefined)).toBeNull()
  })
})
