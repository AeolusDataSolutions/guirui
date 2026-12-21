import { autoLabelEnabled, readChitChatsConfig, requireEnabled } from "../config"

const base = { CHIT_CHATS_CLIENT_ID: "42", CHIT_CHATS_API_TOKEN: "tok" }

describe("readChitChatsConfig", () => {
  it("is off when the client id or token is empty", () => {
    expect(readChitChatsConfig({}).enabled).toBe(false)
    expect(readChitChatsConfig({ CHIT_CHATS_CLIENT_ID: "42" }).enabled).toBe(false)
    expect(readChitChatsConfig({ CHIT_CHATS_API_TOKEN: "tok" }).enabled).toBe(false)
    expect(() => requireEnabled(readChitChatsConfig({}))).toThrow(/not configured/)
  })

  it("defaults to sandbox and builds the sandbox base URL", () => {
    const config = readChitChatsConfig(base)
    expect(config.mode).toBe("sandbox")
    expect(config.baseUrl).toBe("https://staging.chitchats.com/api/v1/clients/42")
  })

  it("uses the live host only in live mode", () => {
    const config = readChitChatsConfig({ ...base, CHIT_CHATS_MODE: "Live" })
    expect(config.baseUrl).toBe("https://chitchats.com/api/v1/clients/42")
  })

  it("rejects any other mode", () => {
    expect(() => readChitChatsConfig({ ...base, CHIT_CHATS_MODE: "prod" })).toThrow(/sandbox/)
  })

  it("rejects a client id that is not a number", () => {
    expect(() => readChitChatsConfig({ ...base, CHIT_CHATS_CLIENT_ID: "4/2" })).toThrow(/number/)
  })

  it("honours CHIT_CHATS_BASE_URL only under NODE_ENV=test", () => {
    const env = { ...base, CHIT_CHATS_BASE_URL: "http://127.0.0.1:9999/" }
    expect(readChitChatsConfig({ ...env, NODE_ENV: "test" }).baseUrl).toBe(
      "http://127.0.0.1:9999/api/v1/clients/42",
    )
    expect(readChitChatsConfig({ ...env, NODE_ENV: "production" }).baseUrl).toBe(
      "https://staging.chitchats.com/api/v1/clients/42",
    )
    expect(readChitChatsConfig(env).baseUrl).toBe("https://staging.chitchats.com/api/v1/clients/42")
  })

  it("takes the manufacturer all or nothing", () => {
    expect(readChitChatsConfig(base).manufacturer).toBeNull()
    expect(() => readChitChatsConfig({ ...base, CHIT_CHATS_MANUFACTURER_NAME: "Guirui" })).toThrow(
      /all set or all empty/,
    )
    const full = readChitChatsConfig({
      ...base,
      CHIT_CHATS_MANUFACTURER_NAME: "Guirui Tea",
      CHIT_CHATS_MANUFACTURER_STREET: "1 Tea Rd",
      CHIT_CHATS_MANUFACTURER_CITY: "Guiyang",
      CHIT_CHATS_MANUFACTURER_PROVINCE: "GZ",
      CHIT_CHATS_MANUFACTURER_POSTAL_CODE: "550000",
      CHIT_CHATS_MANUFACTURER_COUNTRY: "cn",
    })
    expect(full.manufacturer).toEqual({
      contact: "Guirui Tea",
      street: "1 Tea Rd",
      city: "Guiyang",
      province_code: "GZ",
      postal_code: "550000",
      country_code: "CN",
    })
  })

  describe("CHIT_CHATS_AUTO_LABEL", () => {
    it("is off by default and when false", () => {
      expect(readChitChatsConfig(base).autoLabel).toBe(false)
      expect(readChitChatsConfig({ ...base, CHIT_CHATS_AUTO_LABEL: "false" }).autoLabel).toBe(false)
    })

    it("is on for true, in any case", () => {
      expect(readChitChatsConfig({ ...base, CHIT_CHATS_AUTO_LABEL: "True" }).autoLabel).toBe(true)
    })

    it("fails on any other value", () => {
      expect(() => readChitChatsConfig({ ...base, CHIT_CHATS_AUTO_LABEL: "yes" })).toThrow(/CHIT_CHATS_AUTO_LABEL/)
      expect(() => readChitChatsConfig({ CHIT_CHATS_AUTO_LABEL: "1" })).toThrow(/true/)
    })

    it("buys automatically only when the account is configured too", () => {
      expect(autoLabelEnabled(readChitChatsConfig({ ...base, CHIT_CHATS_AUTO_LABEL: "true" }))).toBe(true)
      expect(autoLabelEnabled(readChitChatsConfig({ CHIT_CHATS_AUTO_LABEL: "true" }))).toBe(false)
      expect(autoLabelEnabled(readChitChatsConfig(base))).toBe(false)
    })
  })
})
