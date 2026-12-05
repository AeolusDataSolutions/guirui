import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { renderedProps, notFound } = vi.hoisted(() => ({
  renderedProps: vi.fn(),
  notFound: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/navigation", () => ({ notFound }))
vi.mock("@modules/account/templates/login-template", () => ({
  default: () => <div data-testid="login-template" />,
}))
vi.mock("@modules/account/components/subscription-sign-in", () => ({
  default: (props: {
    mode: string
    countryCode: string
    destination: string
  }) => {
    renderedProps(props)
    return <div data-testid="passwordless-form" />
  },
}))

import LoginSubscriptionDetailPage from "./[id]/page"
import LoginSubscriptionsPage from "./page"

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "true")
  vi.stubEnv("SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED", "true")
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("signed-out subscription login pages", () => {
  it("uses the passwordless form and the exact localized list destination", async () => {
    render(
      await LoginSubscriptionsPage({
        params: Promise.resolve({ countryCode: "ca" }),
      })
    )

    expect(screen.getByTestId("passwordless-form")).toBeInTheDocument()
    expect(renderedProps).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "account",
        countryCode: "ca",
        destination: "/ca/account/subscriptions",
      })
    )
  })

  it("keeps the encoded subscription id in the localized detail destination", async () => {
    render(
      await LoginSubscriptionDetailPage({
        params: Promise.resolve({ countryCode: "ca", id: "sub 1/2?x" }),
      })
    )

    expect(screen.getByTestId("passwordless-form")).toBeInTheDocument()
    expect(renderedProps).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "account",
        countryCode: "ca",
        destination: "/ca/account/subscriptions/sub%201%2F2%3Fx",
      })
    )
  })

  it("renders the ordinary login template when the email sign-in flag is off", async () => {
    vi.stubEnv("SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED", "false")

    render(
      await LoginSubscriptionsPage({
        params: Promise.resolve({ countryCode: "us" }),
      })
    )

    expect(screen.getByTestId("login-template")).toBeInTheDocument()
    expect(screen.queryByTestId("passwordless-form")).not.toBeInTheDocument()
    expect(renderedProps).not.toHaveBeenCalled()
  })

  it("does not expose subscription login when subscriptions are disabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "false")

    await LoginSubscriptionsPage({
      params: Promise.resolve({ countryCode: "us" }),
    })

    expect(notFound).toHaveBeenCalledTimes(1)
  })
})
