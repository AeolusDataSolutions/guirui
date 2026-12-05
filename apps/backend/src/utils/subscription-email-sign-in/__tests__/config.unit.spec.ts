import { MedusaError } from "@medusajs/framework/utils"
import {
  assertSubscriptionEmailSignInConfig,
  assertSubscriptionEmailSignInEnabled,
  isSubscriptionEmailSignInEnabled,
} from "../config"
import { SubscriptionSignInDisabledError } from "../errors"

const smtpEnv = {
  SMTP_ENABLED: "true",
  SMTP_HOST: "smtp.example.test",
  SMTP_USER: "smtp-user",
  SMTP_PASSWORD: "fixture-password",
  SMTP_FROM: "orders@example.test",
}
const jwtEnv = { JWT_SECRET: "fixture-subscription-sign-in-secret" }

describe("subscription email sign-in config", () => {
  it("is disabled unless the flag is exactly true", () => {
    expect(isSubscriptionEmailSignInEnabled({})).toBe(false)
    expect(
      isSubscriptionEmailSignInEnabled({
        SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "TRUE",
      }),
    ).toBe(false)
    expect(
      assertSubscriptionEmailSignInEnabled.bind(null, {}),
    ).toThrow(SubscriptionSignInDisabledError)
  })

  it("does not require Redis or SMTP while disabled", () => {
    expect(() => assertSubscriptionEmailSignInConfig({})).not.toThrow()
  })

  it("fails fast without REDIS_URL when enabled", () => {
    expect(() =>
      assertSubscriptionEmailSignInConfig({
        SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
        ...smtpEnv,
      }),
    ).toThrow(MedusaError)
  })

  it("fails fast without a valid SMTP configuration when enabled", () => {
    expect(() =>
      assertSubscriptionEmailSignInConfig({
        SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
        REDIS_URL: "redis://127.0.0.1:6379",
        ...jwtEnv,
      }),
    ).toThrow(MedusaError)

    expect(() =>
      assertSubscriptionEmailSignInConfig({
        SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
        REDIS_URL: "redis://127.0.0.1:6379",
        ...jwtEnv,
        SMTP_ENABLED: "true",
        SMTP_HOST: "smtp.example.test",
      }),
    ).toThrow(MedusaError)
  })

  it("does not use the development JWT default when enabled", () => {
    expect(() => assertSubscriptionEmailSignInConfig({
      SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
      REDIS_URL: "redis://127.0.0.1:6379",
      ...smtpEnv,
    })).toThrow("requires an explicit JWT_SECRET")
  })

  it("accepts a complete shared-state and SMTP configuration", () => {
    expect(() =>
      assertSubscriptionEmailSignInConfig({
        SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED: "true",
        REDIS_URL: "redis://127.0.0.1:6379",
        ...jwtEnv,
        ...smtpEnv,
      }),
    ).not.toThrow()
  })
})
