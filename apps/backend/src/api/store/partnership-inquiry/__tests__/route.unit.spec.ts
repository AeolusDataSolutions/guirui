import { POST } from "../route"
import { createPartnershipInquiryWorkflow } from "../../../../workflows/partnership/create-partnership-inquiry"
import { subscribeToNewsletterWorkflow } from "../../../../workflows/subscribe-to-newsletter"

jest.mock("../../../../workflows/partnership/create-partnership-inquiry", () => ({
  createPartnershipInquiryWorkflow: jest.fn(),
}))

jest.mock("../../../../workflows/subscribe-to-newsletter", () => ({
  subscribeToNewsletterWorkflow: jest.fn(),
}))

const newsletterMock = subscribeToNewsletterWorkflow as unknown as jest.Mock
const workflowMock = createPartnershipInquiryWorkflow as unknown as jest.Mock

const body = {
  name: "Mei Lin Zhang",
  email: "Mei@Example.com",
  organization: "Corner Run Club",
  partnership_types: ["sampling", "creator"],
  country: "CA",
  city: "Vancouver",
  website_or_social: "@cornerrun",
  audience_reach: "1k-10k",
  timeline: "Spring",
  message: "Hello",
}

async function post(validatedBody: Record<string, unknown>) {
  const run = jest.fn().mockResolvedValue({})
  workflowMock.mockReturnValue({ run })
  const json = jest.fn()
  const res = { status: jest.fn(() => ({ json })) }
  const req = { scope: {}, validatedBody }

  await POST(
    req as unknown as Parameters<typeof POST>[0],
    res as unknown as Parameters<typeof POST>[1]
  )

  return { run, json, res }
}

describe("POST /store/partnership-inquiry", () => {
  beforeEach(() => {
    workflowMock.mockReset()
    newsletterMock.mockReset()
  })

  it("skips the workflow when the honeypot is filled", async () => {
    const { run, json, res } = await post({ ...body, company_website: "spam.example" })

    expect(workflowMock).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("stores the inquiry through the workflow", async () => {
    const { run, json, res } = await post({ ...body, company_website: "" })

    expect(run).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith({
      input: {
        name: "Mei Lin Zhang",
        email: "mei@example.com",
        organization: "Corner Run Club",
        partnership_types: ["sampling", "creator"],
        country: "CA",
        city: "Vancouver",
        website_or_social: "@cornerrun",
        audience_reach: "1k-10k",
        timeline: "Spring",
        message: "Hello",
      },
    })
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("leaves optional fields undefined when they are empty", async () => {
    const { run } = await post({ ...body, city: "", website_or_social: "", timeline: "", message: "" })

    const { input } = run.mock.calls[0][0]
    expect(input.city).toBeUndefined()
    expect(input.website_or_social).toBeUndefined()
    expect(input.timeline).toBeUndefined()
    expect(input.message).toBeUndefined()
  })

  it("subscribes to the newsletter when consent is given and reports acceptance", async () => {
    const newsletterRun = jest.fn().mockResolvedValue({ result: { accepted: true } })
    newsletterMock.mockReturnValue({ run: newsletterRun })

    const { run, json, res } = await post({ ...body, marketing_consent: true })

    expect(run.mock.calls[0][0].input).not.toHaveProperty("marketing_consent")
    expect(newsletterRun).toHaveBeenCalledWith({
      input: { email: "mei@example.com" },
      throwOnError: false,
    })
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true, newsletter_accepted: true })
  })

  it("still answers 201 when the newsletter signup is not accepted", async () => {
    newsletterMock.mockReturnValue({ run: jest.fn().mockResolvedValue({ result: undefined }) })

    const { json, res } = await post({ ...body, marketing_consent: true })

    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true, newsletter_accepted: false })
  })

  it("does not touch the newsletter without consent", async () => {
    const { json } = await post({ ...body, marketing_consent: false })

    expect(newsletterMock).not.toHaveBeenCalled()
    expect(json).toHaveBeenCalledWith({ received: true })
  })
})
