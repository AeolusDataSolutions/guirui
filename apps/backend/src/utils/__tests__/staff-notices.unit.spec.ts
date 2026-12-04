import {
  DEFAULT_STAFF_NOTIFY_EMAIL,
  ambassadorNotifyEmail,
  buildAmbassadorApplicationNotice,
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
