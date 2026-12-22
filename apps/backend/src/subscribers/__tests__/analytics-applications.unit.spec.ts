import { PostHog } from "posthog-node"
import analyticsApplications, { config } from "../analytics-applications"
import { captureServerEvent } from "../../utils/posthog"

jest.mock("posthog-node", () => ({ PostHog: jest.fn() }))

const capture = jest.fn()
const shutdown = jest.fn()
const warn = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  jest.replaceProperty(process, "env", {
    ...process.env,
    POSTHOG_API_KEY: "mock",
    POSTHOG_DISABLED: "false",
  })
  const mockClient = PostHog as jest.Mock
  mockClient.mockImplementation(() => ({ capture, shutdown }))
})
afterEach(() => jest.restoreAllMocks())

const send = (name: string, id = "company_fixture") => analyticsApplications({
  event: { name, data: { id, email: "private@example.test", attribution: "secret" } },
  container: { resolve: () => ({ warn }) },
} as unknown as Parameters<typeof analyticsApplications>[0])

it("blocks all staging delivery even with a key", async () => {
  process.env.POSTHOG_DISABLED = "true"
  await send("company.application_submitted")
  expect(PostHog).not.toHaveBeenCalled()
})

it("routes all three conversions without sending identifiers or attribution", async () => {
  for (const event of config.event as string[]) await send(event)
  expect(capture).toHaveBeenCalledTimes(3)
  expect(JSON.stringify(capture.mock.calls)).not.toMatch(/company_fixture|private|secret/)
  expect(new Set(capture.mock.calls.map(([input]) => input.uuid)).size).toBe(3)
  await send("company.application_submitted")
  expect(capture.mock.calls[3][0].uuid).toBe(capture.mock.calls[0][0].uuid)
})

it("redacts errors and only sends coarse order properties", async () => {
  shutdown.mockRejectedValueOnce(new Error("private@example.test"))
  await captureServerEvent({
    event: "order_placed", recordId: "order_fixture", channel: "retail",
    hasPromotion: true, hasSubscription: false,
  }, { warn })
  expect(warn).toHaveBeenCalledWith("[PostHog] Conversion delivery failed")
  expect(capture.mock.calls[0][0].properties).toEqual({
    channel: "retail", has_promotion: true, has_subscription: false,
    $process_person_profile: false, $geoip_disable: true,
  })
})
