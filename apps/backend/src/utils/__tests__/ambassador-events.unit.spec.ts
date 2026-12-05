import {
  buildAmbassadorApplicationDeclined,
  buildAmbassadorApplicationInvited,
  buildAmbassadorOnboardedNotice,
  buildAmbassadorStatusLink,
  buildAmbassadorWelcome,
} from "../ambassador-events"

const saved = { ...process.env }
afterEach(() => {
  process.env = { ...saved }
})

describe("ambassador event email builders", () => {
  it("builds the invitation payload with regional overview URL and payout method", () => {
    process.env.STOREFRONT_URL = "https://guiruimatcha.com/"
    process.env.ORDER_LINK_SECRET = "s".repeat(32)
    expect(buildAmbassadorApplicationInvited({
      id: "ambapp_1",
      name: "  Mei Qi ",
      email: "mei@example.com",
      country: "CA",
    })).toEqual({
      metricName: "Ambassador Application Invited",
      profile: { email: "mei@example.com", first_name: "Mei" },
      properties: {
        Country: "CA",
        OverviewURL: "https://guiruimatcha.com/ca/ambassadors",
        OnboardingURL: expect.stringMatching(/^https:\/\/guiruimatcha\.com\/ca\/ambassadors\/join\//),
        PayoutMethod: "Interac e-Transfer",
      },
      uniqueId: "ambassador-application-invited-ambapp_1",
    })

    delete process.env.STOREFRONT_URL
    delete process.env.ORDER_LINK_SECRET
    const withoutUrl = buildAmbassadorApplicationInvited({
      id: "ambapp_2",
      name: "Lee",
      email: "lee@example.com",
      country: "US",
    })
    expect(withoutUrl.properties).toEqual({ Country: "US", PayoutMethod: "PayPal" })
  })

  it("builds the declined payload with a stable uniqueId", () => {
    expect(buildAmbassadorApplicationDeclined({
      id: "ambapp_3",
      name: "   ",
      email: "sam@example.com",
      country: "US",
    })).toEqual({
      metricName: "Ambassador Application Declined",
      profile: { email: "sam@example.com" },
      properties: {},
      uniqueId: "ambassador-application-declined-ambapp_3",
    })
  })

  it("builds US and CA welcome payloads with referral links, thresholds, and payout email fallback", () => {
    process.env.STOREFRONT_URL = "https://guiruimatcha.com"
    const us = buildAmbassadorWelcome({
      id: "amb_1",
      name: "Mei Qi",
      email: "mei@example.com",
      country: "US",
      code: "MEIQI 15",
      payout_email: null,
    })
    expect(us).toEqual({
      metricName: "Ambassador Welcome",
      profile: { email: "mei@example.com", first_name: "Mei" },
      properties: {
        Code: "MEIQI 15",
        Country: "US",
        PrimaryLink: "https://guiruimatcha.com/us?ref=MEIQI%2015",
        SecondaryLink: "https://guiruimatcha.com/ca?ref=MEIQI%2015",
        SecondaryCountryLabel: "Canadian",
        StatusURL: "https://guiruimatcha.com/us/ambassadors/status",
        PayoutMethod: "PayPal",
        PayoutThreshold: "US$25",
        PayoutEmail: "mei@example.com",
      },
      uniqueId: "ambassador-welcome-amb_1",
    })

    const ca = buildAmbassadorWelcome({
      id: "amb_2",
      name: "Alex",
      email: "alex@example.com",
      country: "CA",
      code: "ALEX15",
      payout_email: "payout@example.com",
    })
    expect(ca.properties).toMatchObject({
      Country: "CA",
      PrimaryLink: "https://guiruimatcha.com/ca?ref=ALEX15",
      SecondaryLink: "https://guiruimatcha.com/us?ref=ALEX15",
      SecondaryCountryLabel: "US",
      StatusURL: "https://guiruimatcha.com/ca/ambassadors/status",
      PayoutMethod: "Interac e-Transfer",
      PayoutThreshold: "C$35",
      PayoutEmail: "payout@example.com",
    })
  })

  it("builds the status magic-link and onboarded notice payloads", () => {
    process.env.STOREFRONT_URL = "https://guiruimatcha.com"
    process.env.ORDER_LINK_SECRET = "s".repeat(32)
    process.env.MEDUSA_BACKEND_URL = "https://api.example.com"

    const statusPayload = buildAmbassadorStatusLink(
      { id: "amb_1", name: "Mei Qi", email: "mei@example.com", country: "CA" },
      "req_1",
    )
    expect(statusPayload).toMatchObject({
      metricName: "Ambassador Status Link",
      profile: { email: "mei@example.com", first_name: "Mei" },
      properties: {
        StatusURL: expect.stringMatching(/^https:\/\/guiruimatcha\.com\/ca\/ambassadors\/status\//),
      },
      uniqueId: "ambassador-status-link-amb_1-req_1",
    })

    const notice = buildAmbassadorOnboardedNotice(
      {
        id: "amb_1",
        name: "Mei Qi",
        email: "mei@example.com",
        country: "CA",
        code: "MEI15",
        payout_email: null,
        notes: "100 Main St",
      },
      "cafes@guiruimatcha.com",
    )
    expect(notice).toMatchObject({
      metricName: "Ambassador Onboarded",
      profile: { email: "cafes@guiruimatcha.com" },
      properties: {
        Code: "MEI15",
        PayoutEmail: "mei@example.com",
        Notes: "100 Main St",
        AdminURL: "https://api.example.com/app/ambassadors",
      },
      uniqueId: "ambassador-onboarded-amb_1",
    })
  })
})
