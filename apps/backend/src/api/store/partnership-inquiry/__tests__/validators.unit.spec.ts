import { StorePartnershipInquiry } from "../validators"

const valid = {
  name: "Mei Lin",
  email: "mei@example.com",
  organization: "Corner Run Club",
  partnership_types: ["sampling"],
}

describe("StorePartnershipInquiry", () => {
  it("accepts a valid body and applies defaults", () => {
    const result = StorePartnershipInquiry.safeParse(valid)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.country).toBe("US")
      expect(result.data.audience_reach).toBe("not-sure")
      expect(result.data).not.toHaveProperty("marketing_consent")
      expect(result.data.company_website).toBeUndefined()
    }
  })

  it("accepts every partnership type at once", () => {
    const result = StorePartnershipInquiry.safeParse({
      ...valid,
      partnership_types: [
        "cafe-feature",
        "tasting-popup",
        "sampling",
        "collaboration",
        "corporate-gifting",
        "creator",
        "other",
      ],
    })

    expect(result.success).toBe(true)
  })

  it("rejects an empty partnership_types array", () => {
    expect(
      StorePartnershipInquiry.safeParse({ ...valid, partnership_types: [] }).success
    ).toBe(false)
  })

  it("rejects an unknown partnership type", () => {
    expect(
      StorePartnershipInquiry.safeParse({ ...valid, partnership_types: ["barter"] })
        .success
    ).toBe(false)
  })

  it("rejects a missing organization and a bad email", () => {
    expect(
      StorePartnershipInquiry.safeParse({ ...valid, organization: "" }).success
    ).toBe(false)
    expect(
      StorePartnershipInquiry.safeParse({ ...valid, email: "nope" }).success
    ).toBe(false)
  })

  it("lowercases the email and drops unknown keys such as marketing_consent", () => {
    const result = StorePartnershipInquiry.safeParse({
      ...valid,
      email: "Mei@Example.COM",
      marketing_consent: true,
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe("mei@example.com")
      expect(result.data).not.toHaveProperty("marketing_consent")
    }
  })

  it("rejects an unknown audience_reach", () => {
    expect(
      StorePartnershipInquiry.safeParse({ ...valid, audience_reach: "huge" }).success
    ).toBe(false)
  })
})
