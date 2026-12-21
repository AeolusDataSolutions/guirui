import {
  DEFAULT_STAFF_NOTIFY_EMAIL,
  ambassadorNotifyEmail,
  buildAmbassadorApplicationConfirmation,
  buildAmbassadorApplicationNotice,
  buildAutoLabelFailedNotice,
  buildPartnershipInquiryConfirmation,
  buildPartnershipInquiryNotice,
  partnershipNotifyEmail,
} from "../staff-notices"

const saved = { ...process.env }
afterEach(() => {
  process.env = { ...saved }
})

it("builds the partnership notice with a stable uniqueId and admin link", () => {
  process.env.MEDUSA_BACKEND_URL = "https://api.example.com/"
  const payload = buildPartnershipInquiryNotice({
    id: "pinq_1", name: "Mei", email: "mei@example.com", organization: "Run Club",
    partnership_types: ["sampling", "creator"], country: "CA", city: null, message: "Hi",
  }, "hello@guiruimatcha.com")
  expect(payload).toMatchObject({
    metricName: "Partnership Inquiry",
    profile: { email: "hello@guiruimatcha.com" },
    uniqueId: "partnership-inquiry-pinq_1",
    properties: { Organization: "Run Club", Types: "sampling, creator", AdminURL: "https://api.example.com/app/partnerships" },
  })
  expect(payload.properties).not.toHaveProperty("City")
})

it("builds the ambassador notice with a stable uniqueId and admin link", () => {
  process.env.MEDUSA_BACKEND_URL = "https://api.example.com"
  expect(buildAmbassadorApplicationNotice({
    id: "amba_1", name: "Mei", email: "m@example.com", country: "US", where_you_share: "IG", message: null,
  }, "hello@guiruimatcha.com")).toMatchObject({
    metricName: "Ambassador Application",
    uniqueId: "ambassador-application-amba_1",
    properties: { WhereYouShare: "IG", AdminURL: "https://api.example.com/app/ambassadors" },
  })
})

it("builds the partnership confirmation for the inquirer", () => {
  const payload = buildPartnershipInquiryConfirmation({
    id: "pinq_1", name: "Mei Lin", email: "mei@example.com", organization: "Run Club",
    partnership_types: ["sampling", "creator"], country: "CA", city: "Vancouver", message: "Hi",
  })
  expect(payload).toMatchObject({
    metricName: "Partnership Inquiry Received",
    profile: { email: "mei@example.com", first_name: "Mei" },
    uniqueId: "partnership-inquiry-received-pinq_1",
    properties: { Organization: "Run Club", Name: "Mei Lin", Types: "sampling, creator", Country: "CA" },
  })
  expect(payload.properties).not.toHaveProperty("City")
  expect(payload.properties).not.toHaveProperty("Message")
})

it("builds the ambassador confirmation for the applicant and omits empty fields", () => {
  const payload = buildAmbassadorApplicationConfirmation({
    id: "amba_1", name: "  Mei Qi ", email: "m@example.com", country: null, where_you_share: "IG", message: "Hi",
  })
  expect(payload).toMatchObject({
    metricName: "Ambassador Application Received",
    profile: { email: "m@example.com", first_name: "Mei" },
    uniqueId: "ambassador-application-received-amba_1",
    properties: { Name: "  Mei Qi ", WhereYouShare: "IG" },
  })
  expect(payload.properties).not.toHaveProperty("Country")
  expect(payload.properties).not.toHaveProperty("Message")
  expect(buildAmbassadorApplicationConfirmation({ id: "a2", name: " ", email: "x@example.com" }).profile)
    .toEqual({ email: "x@example.com" })
})

it("falls back to the brand address and honours the env overrides", () => {
  delete process.env.PARTNERSHIP_NOTIFY_EMAIL
  delete process.env.AMBASSADOR_NOTIFY_EMAIL
  expect(partnershipNotifyEmail()).toBe(DEFAULT_STAFF_NOTIFY_EMAIL)
  expect(ambassadorNotifyEmail()).toBe("hello@guiruimatcha.com")
  process.env.PARTNERSHIP_NOTIFY_EMAIL = "p@example.com"
  process.env.AMBASSADOR_NOTIFY_EMAIL = "a@example.com"
  expect(partnershipNotifyEmail()).toBe("p@example.com")
  expect(ambassadorNotifyEmail()).toBe("a@example.com")
})

describe("buildAutoLabelFailedNotice", () => {
  it("names the order and the reason for staff", () => {
    process.env.MEDUSA_BACKEND_URL = "https://api.example.com"
    expect(
      buildAutoLabelFailedNotice(
        { id: "order_1", display_id: 7, order_code: { code: "AB12CD" }, email: "buyer@example.com" },
        "Chasen has no height set.",
      ),
    ).toEqual({
      metricName: "Chit Chats Label Needs Attention",
      profile: { email: "hello@guiruimatcha.com" },
      properties: {
        OrderNumber: "AB12CD",
        CustomerEmail: "buyer@example.com",
        Reason: "Chasen has no height set.",
        AdminURL: "https://api.example.com/app/orders/order_1",
      },
      uniqueId: "auto-label-failed-order_1",
    })
  })
})
