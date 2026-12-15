import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { verifyWholesaleInvite } from "../../utils/wholesale-invite-links"
import createWholesaleInvite from "../wholesale-invite"

const secret = "unit-test-jwt-secret"
const saved = process.env.WHOLESALE_URL

function run(args: string[]) {
  const logger = { info: jest.fn() }
  const container = {
    resolve: (key: string) =>
      key === ContainerRegistrationKeys.LOGGER
        ? logger
        : { projectConfig: { http: { jwtSecret: secret } } },
  }
  const done = createWholesaleInvite({ container, args } as never)
  return { done, logger }
}

describe("wholesale-invite script", () => {
  beforeEach(() => {
    process.env.WHOLESALE_URL = "https://wholesale.example.com/"
  })
  afterAll(() => {
    if (saved === undefined) delete process.env.WHOLESALE_URL
    else process.env.WHOLESALE_URL = saved
  })

  it.each(["us", "ca"])("prints the %s application link", async (country) => {
    const { done, logger } = run(["Buyer@Example.com", country])
    await done

    const url = new URL(logger.info.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe(
      `https://wholesale.example.com/${country}/apply`,
    )
    expect(
      verifyWholesaleInvite(url.searchParams.get("invite")!, { secret }),
    ).toEqual({ status: "valid", email: "buyer@example.com" })
  })

  it.each([
    [[]],
    [["buyer@example.com"]],
    [["not-an-email", "us"]],
    [["buyer@example.com", "fr"]],
  ])("refuses arguments %j", async (args) => {
    const { done, logger } = run(args)

    await expect(done).rejects.toThrow("Usage")
    expect(logger.info).not.toHaveBeenCalled()
  })

  it("fails when the wholesale origin is not configured", async () => {
    delete process.env.WHOLESALE_URL

    await expect(run(["buyer@example.com", "us"]).done).rejects.toThrow(
      "WHOLESALE_URL",
    )
  })
})
