import { isOutreachTokenValid } from "../outreach-token"

const TOKEN = "a".repeat(20) + "b".repeat(20)

describe("isOutreachTokenValid", () => {
  it("accepts the configured token as a Bearer token", () => {
    expect(isOutreachTokenValid(`Bearer ${TOKEN}`, TOKEN)).toBe(true)
    expect(isOutreachTokenValid(`bearer ${TOKEN}`, ` ${TOKEN} `)).toBe(true)
  })

  it("refuses a wrong, missing or differently shaped token", () => {
    expect(isOutreachTokenValid(`Bearer ${TOKEN}x`, TOKEN)).toBe(false)
    expect(isOutreachTokenValid(undefined, TOKEN)).toBe(false)
    expect(isOutreachTokenValid(TOKEN, TOKEN)).toBe(false)
    expect(isOutreachTokenValid(`Basic ${TOKEN}`, TOKEN)).toBe(false)
  })

  it("stays closed when no token, or a short one, is configured", () => {
    expect(isOutreachTokenValid("Bearer ", undefined)).toBe(false)
    expect(isOutreachTokenValid("Bearer ", "")).toBe(false)
    expect(isOutreachTokenValid("Bearer short", "short")).toBe(false)
  })
})
