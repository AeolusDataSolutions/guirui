import handler from "../wholesale-application-submitted"
import { dispatchServiceEmails, isEmailDelivery } from "../../email/dispatch"
import { loadCompanyWithApplicant } from "../../utils/wholesale-company-lookup"

jest.mock("../../email/dispatch", () => ({
  dispatchServiceEmails: jest.fn(),
  isEmailDelivery: jest.fn(),
}))
jest.mock("../../utils/wholesale-company-lookup", () => ({
  loadCompanyWithApplicant: jest.fn(),
}))

const found = {
  company: { id: "comp_1", name: "Test Cafe", country: "us" },
  applicant: { email: "buyer@example.com", first_name: "Ada" },
}

const run = (data: { id: string; invited?: true }) =>
  handler({
    event: { name: "company.application_submitted", data },
    container: { resolve: () => ({ warn: jest.fn() }) },
    pluginOptions: {},
  } as never)

const sentMetrics = () =>
  jest
    .mocked(dispatchServiceEmails)
    .mock.calls[0][0].map((payload) => payload.metricName)

describe("wholesaleApplicationSubmittedHandler", () => {
  beforeEach(() => {
    jest.resetAllMocks()
    jest.mocked(isEmailDelivery).mockResolvedValue(true)
    jest.mocked(loadCompanyWithApplicant).mockResolvedValue(found as never)
  })

  it("sends the receipt and the staff notice", async () => {
    await run({ id: "comp_1" })

    expect(sentMetrics()).toEqual([
      "Wholesale Application Received",
      "Wholesale Application Internal Notice",
    ])
  })

  it("sends only the staff notice for an invited applicant", async () => {
    await run({ id: "comp_1", invited: true })

    expect(sentMetrics()).toEqual(["Wholesale Application Internal Notice"])
  })

  it.each([
    [{ id: "comp_1" }, { id: "comp_1" }],
    [
      { id: "comp_1", invited: true as const },
      { id: "comp_1", invited: true },
    ],
  ])("re-publishes %j for delivery as %j", async (data, references) => {
    jest.mocked(isEmailDelivery).mockResolvedValue(false)

    await run(data)

    expect(jest.mocked(isEmailDelivery).mock.calls[0][2]).toEqual(references)
    expect(dispatchServiceEmails).not.toHaveBeenCalled()
  })
})
