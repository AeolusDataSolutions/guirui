import { StoreAmbassadorApplication } from "../validators"

const valid = {
  name: "Mei Qi",
  email: "meiqi@example.com",
  country: "US",
  where_you_share: "@meiqi on Instagram",
}

describe("StoreAmbassadorApplication", () => {
  it("accepts a valid body without the optional fields", () => {
    const result = StoreAmbassadorApplication.safeParse(valid)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.message).toBeUndefined()
      expect(result.data.company_website).toBeUndefined()
    }
  })

  it("trims strings", () => {
    const result = StoreAmbassadorApplication.safeParse({
      ...valid,
      name: "  Mei Qi  ",
      where_you_share: "  @meiqi  ",
      message: "  Hello  ",
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.name).toBe("Mei Qi")
      expect(result.data.where_you_share).toBe("@meiqi")
      expect(result.data.message).toBe("Hello")
    }
  })

  it("accepts the two paid countries", () => {
    for (const country of ["US", "CA"]) {
      expect(StoreAmbassadorApplication.safeParse({ ...valid, country }).success).toBe(true)
    }
  })

  it("rejects any other country, and a missing one", () => {
    expect(StoreAmbassadorApplication.safeParse({ ...valid, country: "Other" }).success).toBe(false)
    expect(StoreAmbassadorApplication.safeParse({ ...valid, country: "GB" }).success).toBe(false)
    const { country: _country, ...withoutCountry } = valid
    expect(StoreAmbassadorApplication.safeParse(withoutCountry).success).toBe(false)
  })

  it("rejects a bad email, and blank name or where_you_share", () => {
    expect(StoreAmbassadorApplication.safeParse({ ...valid, email: "nope" }).success).toBe(false)
    expect(StoreAmbassadorApplication.safeParse({ ...valid, name: "   " }).success).toBe(false)
    expect(StoreAmbassadorApplication.safeParse({ ...valid, where_you_share: "" }).success).toBe(false)
  })

  it("rejects over-long values", () => {
    expect(StoreAmbassadorApplication.safeParse({ ...valid, name: "a".repeat(121) }).success).toBe(false)
    expect(
      StoreAmbassadorApplication.safeParse({ ...valid, where_you_share: "a".repeat(501) }).success
    ).toBe(false)
    expect(
      StoreAmbassadorApplication.safeParse({ ...valid, message: "a".repeat(2001) }).success
    ).toBe(false)
  })
})
