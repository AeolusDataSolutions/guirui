import { US_STATE_CODES, isUsCountry, normalizeState, toUsAddress } from "../address"

const ALL_CODES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
  "DC", "PR", "GU", "VI", "AS", "MP",
]

describe("US_STATE_CODES", () => {
  it("covers the 50 states, DC and the five territories", () => {
    expect(new Set(Object.values(US_STATE_CODES))).toEqual(new Set(ALL_CODES))
    expect(ALL_CODES).toHaveLength(56)
  })

  it("is keyed by lowercase single-spaced names", () => {
    for (const name of Object.keys(US_STATE_CODES)) {
      expect(name).toBe(name.toLowerCase().replace(/\s+/g, " ").trim())
    }
  })
})

describe("normalizeState", () => {
  it.each(ALL_CODES)("keeps the code %s", (code) => {
    expect(normalizeState(code)).toBe(code)
    expect(normalizeState(code.toLowerCase())).toBe(code)
    expect(normalizeState(`us-${code.toLowerCase()}`)).toBe(code)
  })

  it("takes the segment after the last dash and uppercases it", () => {
    expect(normalizeState("us-ca")).toBe("CA")
    expect(normalizeState("CA")).toBe("CA")
    expect(normalizeState("ca")).toBe("CA")
    expect(normalizeState(" US-ny ")).toBe("NY")
  })

  it("maps full state names to their codes, ignoring case and extra spaces", () => {
    expect(normalizeState("California")).toBe("CA")
    expect(normalizeState("  new   york ")).toBe("NY")
    expect(normalizeState("NEW HAMPSHIRE")).toBe("NH")
    expect(normalizeState("puerto rico")).toBe("PR")
    expect(normalizeState("District of Columbia")).toBe("DC")
    expect(normalizeState("Guam")).toBe("GU")
    expect(normalizeState("U.S. Virgin Islands")).toBe("VI")
    expect(normalizeState("American Samoa")).toBe("AS")
    expect(normalizeState("Northern Mariana Islands")).toBe("MP")
  })

  it("drops values that are not a US state, DC or territory", () => {
    expect(normalizeState("Narnia")).toBeUndefined()
    expect(normalizeState("ON")).toBeUndefined()
    expect(normalizeState("XX")).toBeUndefined()
    expect(normalizeState("Californiaa")).toBeUndefined()
    expect(normalizeState("us-")).toBeUndefined()
  })

  it("returns undefined when nothing usable is given", () => {
    expect(normalizeState(undefined)).toBeUndefined()
    expect(normalizeState(null)).toBeUndefined()
    expect(normalizeState("")).toBeUndefined()
    expect(normalizeState("   ")).toBeUndefined()
  })
})

describe("isUsCountry", () => {
  it("matches us in any case", () => {
    expect(isUsCountry("us")).toBe(true)
    expect(isUsCountry("US")).toBe(true)
    expect(isUsCountry(" us ")).toBe(true)
    expect(isUsCountry("ca")).toBe(false)
    expect(isUsCountry(undefined)).toBe(false)
    expect(isUsCountry(null)).toBe(false)
  })
})

describe("toUsAddress", () => {
  const base = {
    country_code: "us",
    province_code: "wa",
    address_1: "1 Pike St",
    address_2: "Apt 4",
    city: "Seattle",
    postal_code: "98104",
  }

  it("builds a full address", () => {
    expect(toUsAddress(base)).toEqual({
      line1: "1 Pike St",
      line2: "Apt 4",
      city: "Seattle",
      state: "WA",
      postalCode: "98104",
      country: "US",
    })
  })

  it("accepts a ZIP-only address and leaves the state undefined", () => {
    for (const province_code of [undefined, null, "", "   "]) {
      const address = toUsAddress({ ...base, province_code })
      expect(address).not.toBeNull()
      expect(address?.state).toBeUndefined()
      expect(address?.postalCode).toBe("98104")
    }
  })

  it("drops a state it cannot recognise instead of sending it", () => {
    expect(toUsAddress({ ...base, province_code: "Narnia" })?.state).toBeUndefined()
  })

  it("normalizes the state from names and prefixed codes", () => {
    expect(toUsAddress({ ...base, province_code: "California" })?.state).toBe("CA")
    expect(toUsAddress({ ...base, province_code: "us-ca" })?.state).toBe("CA")
  })

  it("keeps a ZIP or ZIP+4 as typed, trimmed only", () => {
    expect(toUsAddress({ ...base, postal_code: "  98104-1234 " })?.postalCode).toBe("98104-1234")
    expect(toUsAddress({ ...base, postal_code: " 98104" })?.postalCode).toBe("98104")
  })

  it("returns null for a postal code that is not a 5-digit ZIP or ZIP+4", () => {
    for (const postal_code of ["9810 4", "9810", "981044", "98104-12", "98104 1234", "abcde", "98104x", "-"]) {
      expect(toUsAddress({ ...base, postal_code })).toBeNull()
    }
  })

  it("returns null when address text is longer than 100 characters", () => {
    const long = "x".repeat(101)
    for (const field of ["address_1", "address_2", "city", "province_code"] as const) {
      expect(toUsAddress({ ...base, [field]: long })).toBeNull()
    }
  })

  it("accepts address text of exactly 100 characters", () => {
    expect(toUsAddress({ ...base, address_1: "x".repeat(100) })).not.toBeNull()
  })

  it("returns null without a postal code", () => {
    for (const postal_code of [undefined, null, "", "   "]) {
      expect(toUsAddress({ ...base, postal_code })).toBeNull()
    }
  })

  it("returns null for a non-US country", () => {
    expect(toUsAddress({ ...base, country_code: "ca" })).toBeNull()
    expect(toUsAddress({ ...base, country_code: undefined })).toBeNull()
  })

  it("treats the country case-insensitively and does not mutate its input", () => {
    const input = { ...base, country_code: "US" }
    const snapshot = JSON.parse(JSON.stringify(input))
    expect(toUsAddress(input)).not.toBeNull()
    expect(input).toEqual(snapshot)
  })
})
